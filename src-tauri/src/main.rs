#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::{io::Write, sync::{Mutex, atomic::{AtomicBool, AtomicU64, Ordering}}, time::{Duration, Instant}};
use serde::{Deserialize, Serialize};
use tauri::{Emitter, Manager, PhysicalPosition, LogicalSize, WebviewUrl, WebviewWindowBuilder};
use tauri::{menu::{Menu, MenuBuilder, MenuItem}, tray::TrayIconBuilder};

struct Movimiento {
    caminando: bool,
    ultimo_dibujo: Instant,
    arrastre: Option<(PhysicalPosition<f64>, PhysicalPosition<i32>)>,
    mascara: Option<(Vec<u8>, Vec<u8>)>,
    cayendo: bool,
    generacion_caida: u64,
}

struct Bandeja { disponible: AtomicBool, ocultacion: AtomicU64 }

#[derive(Clone, Serialize, Deserialize)]
#[serde(default)]
struct Ajustes { version: u32, escala: u32, actividad: String, altura: i32, parca: bool }

impl Default for Ajustes {
    fn default() -> Self { Self { version: 1, escala: 1, actividad: "normal".into(), altura: 0, parca: false } }
}

impl Ajustes {
    fn validar(&self) -> Result<(), String> {
        if self.version != 1 || !(1..=3).contains(&self.escala) || !(0..=500).contains(&self.altura)
            || !["tranquilo", "normal", "jugueton"].contains(&self.actividad.as_str()) {
            return Err("Preferencias fuera de los valores permitidos".into());
        }
        Ok(())
    }
}

#[tauri::command]
fn obtener_ajustes(estado: tauri::State<'_, Mutex<Ajustes>>) -> Result<Ajustes, String> {
    Ok(estado.lock().map_err(|e| e.to_string())?.clone())
}

#[tauri::command]
fn guardar_ajustes(app: tauri::AppHandle, ajustes: Ajustes, estado: tauri::State<'_, Mutex<Ajustes>>) -> Result<(), String> {
    ajustes.validar()?;
    let directorio = app.path().app_config_dir().map_err(|e| e.to_string())?;
    std::fs::create_dir_all(&directorio).map_err(|e| e.to_string())?;
    let mut temporal = tempfile::NamedTempFile::new_in(&directorio).map_err(|e| e.to_string())?;
    serde_json::to_writer(&mut temporal, &ajustes).map_err(|e| e.to_string())?;
    temporal.flush().map_err(|e| e.to_string())?;
    temporal.as_file().sync_all().map_err(|e| e.to_string())?;
    temporal.persist(directorio.join("ajustes.json")).map_err(|e| e.to_string())?;
    *estado.lock().map_err(|e| e.to_string())? = ajustes.clone();
    if let Some(ventana) = app.get_webview_window("main") {
        ventana.set_size(LogicalSize::new(144 * ajustes.escala, 96 * ajustes.escala)).map_err(|e| e.to_string())?;
        if let (Ok(Some(monitor)), Ok(posicion), Ok(tamano)) = (ventana.current_monitor(), ventana.outer_position(), ventana.outer_size()) {
            let area = monitor.work_area();
            let x = posicion.x.clamp(area.position.x, area.position.x.saturating_add(area.size.width.saturating_sub(tamano.width) as i32));
            let y = y_suelo(&monitor, tamano.height, ajustes.altura);
            ventana.set_position(PhysicalPosition::new(x, y)).map_err(|e| e.to_string())?;
        }
        ventana.emit("pet://ajustes", ajustes).map_err(|e| e.to_string())?;
    }
    Ok(())
}

fn abrir_preferencias(app: &tauri::AppHandle) -> tauri::Result<()> {
    if let Some(ventana) = app.get_webview_window("preferencias") {
        ventana.show()?;
        ventana.set_focus()?;
    } else {
        WebviewWindowBuilder::new(app, "preferencias", WebviewUrl::App("preferencias.html".into()))
            .title("Configuraciones de la mascota").inner_size(420.0, 535.0).build()?;
    }
    Ok(())
}

#[tauri::command]
fn registrar_mascara(bits: Vec<u8>, hover: Vec<u8>, estado: tauri::State<'_, Mutex<Movimiento>>) -> Result<(), String> {
    if bits.len() != 144 * 96 / 8 || hover.len() != bits.len() { return Err("Tamaño de máscara inválido".into()); }
    estado.lock().map_err(|e| e.to_string())?.mascara = Some((bits, hover));
    Ok(())
}

#[tauri::command]
fn limpiar_mascara(estado: tauri::State<'_, Mutex<Movimiento>>) -> Result<(), String> {
    estado.lock().map_err(|e| e.to_string())?.mascara = None;
    Ok(())
}

fn pixel_opaco(mascara: &[u8], x: usize, y: usize) -> bool {
    if x >= 144 || y >= 96 || mascara.len() != 144 * 96 / 8 { return false; }
    let indice = y * 144 + x;
    mascara[indice / 8] & (1 << (indice % 8)) != 0
}

#[tauri::command]
fn confirmar_dibujo(caminando: bool, estado: tauri::State<'_, Mutex<Movimiento>>) {
    if let Ok(mut estado) = estado.lock() {
        estado.caminando = caminando;
        estado.ultimo_dibujo = Instant::now();
    }
}

#[tauri::command]
fn iniciar_arrastre(ventana: tauri::WebviewWindow, estado: tauri::State<'_, Mutex<Movimiento>>) -> Result<(), String> {
    let cursor = ventana.cursor_position().map_err(|e| e.to_string())?;
    let posicion = ventana.outer_position().map_err(|e| e.to_string())?;
    let mut estado = estado.lock().map_err(|e| e.to_string())?;
    estado.caminando = false;
    estado.generacion_caida = estado.generacion_caida.wrapping_add(1);
    estado.cayendo = false;
    estado.arrastre = Some((cursor, posicion));
    Ok(())
}

#[tauri::command]
fn mover_arrastre(ventana: tauri::WebviewWindow, estado: tauri::State<'_, Mutex<Movimiento>>) -> Result<(), String> {
    let origen = estado.lock().map_err(|e| e.to_string())?.arrastre;
    if let Some((cursor_inicial, posicion_inicial)) = origen {
        let cursor = ventana.cursor_position().map_err(|e| e.to_string())?;
        let x = posicion_inicial.x.saturating_add((cursor.x - cursor_inicial.x).round() as i32);
        let y = posicion_inicial.y.saturating_add((cursor.y - cursor_inicial.y).round() as i32);
        ventana.set_position(PhysicalPosition::new(x, y)).map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
fn terminar_arrastre(ventana: tauri::WebviewWindow, estado: tauri::State<'_, Mutex<Movimiento>>, ajustes: tauri::State<'_, Mutex<Ajustes>>) -> Result<(), String> {
    let generacion = {
        let mut estado = estado.lock().map_err(|e| e.to_string())?;
        estado.arrastre = None;
        estado.cayendo = true;
        estado.generacion_caida = estado.generacion_caida.wrapping_add(1);
        estado.generacion_caida
    };
    let altura = ajustes.lock().map_err(|e| e.to_string())?.altura;
    let monitor = ventana.current_monitor().ok().flatten().or_else(|| ventana.primary_monitor().ok().flatten());
    if let (Some(monitor), Ok(posicion), Ok(tamano)) = (monitor, ventana.outer_position(), ventana.outer_size()) {
        let area = monitor.work_area();
        let izquierda = area.position.x;
        let derecha = izquierda.saturating_add(area.size.width.saturating_sub(tamano.width) as i32);
        let y = y_suelo(&monitor, tamano.height, altura);
        let x = posicion.x.clamp(izquierda, derecha);
        let app = ventana.app_handle().clone();
        std::thread::spawn(move || {
            for paso in 1..=12 {
                std::thread::sleep(Duration::from_millis(16));
                let estado = app.state::<Mutex<Movimiento>>();
                let Ok(estado) = estado.lock() else { return };
                if estado.generacion_caida != generacion { return; }
                drop(estado);
                let t = paso as f64 / 12.0;
                let progreso = 1.0 - (1.0 - t) * (1.0 - t);
                let actual = posicion.y as f64 + (y as f64 - posicion.y as f64) * progreso;
                if ventana.set_position(PhysicalPosition::new(x, actual.round() as i32)).is_err() { break; }
            }
            if let Ok(mut estado) = app.state::<Mutex<Movimiento>>().lock() {
                if estado.generacion_caida == generacion { estado.cayendo = false; }
            };
        });
    } else {
        estado.lock().map_err(|e| e.to_string())?.cayendo = false;
    }
    Ok(())
}

#[tauri::command]
fn mostrar_contextual(ventana: tauri::WebviewWindow, menu: tauri::State<'_, Menu<tauri::Wry>>) -> Result<(), String> {
    ventana.popup_menu(menu.inner()).map_err(|error| error.to_string())
}

fn avanzar(x: i32, direccion: i32, izquierda: i32, derecha: i32, distancia: i32) -> (i32, i32) {
    if derecha <= izquierda { return (izquierda, 1); }
    let siguiente = x.saturating_add(direccion * distancia);
    if siguiente >= derecha { (derecha, -1) }
    else if siguiente <= izquierda { (izquierda, 1) }
    else { (siguiente, direccion) }
}

fn y_suelo(monitor: &tauri::Monitor, alto: u32, altura: i32) -> i32 {
    let area = monitor.work_area();
    let separacion = (f64::from(altura) * monitor.scale_factor()).round() as i32;
    area.position.y.saturating_add(area.size.height.saturating_sub(alto) as i32)
        .saturating_sub(separacion).max(area.position.y)
}

fn main() {
    tauri::Builder::default()
        .manage(Mutex::new(Movimiento { caminando: false, ultimo_dibujo: Instant::now(), arrastre: None, mascara: None, cayendo: false, generacion_caida: 0 }))
        .manage(Bandeja { disponible: AtomicBool::new(false), ocultacion: AtomicU64::new(0) })
        .manage(Mutex::new(Ajustes::default()))
        .invoke_handler(tauri::generate_handler![confirmar_dibujo, mostrar_contextual, iniciar_arrastre, mover_arrastre, terminar_arrastre, registrar_mascara, limpiar_mascara, obtener_ajustes, guardar_ajustes])
        .on_menu_event(|app, evento| {
            if let Some(ventana) = app.get_webview_window("main") {
                match evento.id().as_ref() {
                    "pausa" => { let _ = ventana.emit("pet://alternar-pausa", ()); }
                    "mostrar" => { app.state::<Bandeja>().ocultacion.fetch_add(1, Ordering::Relaxed); let _ = ventana.show(); }
                    "ocultar" => {
                        let bandeja = app.state::<Bandeja>();
                        if bandeja.disponible.load(Ordering::Relaxed) {
                            let generacion = bandeja.ocultacion.fetch_add(1, Ordering::Relaxed) + 1;
                            if ventana.hide().is_ok() {
                                let app = app.clone();
                                std::thread::spawn(move || {
                                    std::thread::sleep(Duration::from_secs(60));
                                    if app.state::<Bandeja>().ocultacion.load(Ordering::Relaxed) == generacion {
                                        if let Some(ventana) = app.get_webview_window("main") { let _ = ventana.show(); }
                                    }
                                });
                            }
                        }
                    }
                    "preferencias" => { if let Err(error) = abrir_preferencias(app) { eprintln!("No se pudieron abrir las preferencias: {error}"); } }
                    "salir" => app.exit(0),
                    _ => {}
                }
            }
        })
        .setup(|app| {
            let ventana = app.get_webview_window("main").expect("Falta la ventana de la mascota");
            let ajustes = app.path().app_config_dir().ok().and_then(|p| std::fs::read(p.join("ajustes.json")).ok())
                .and_then(|bytes| serde_json::from_slice::<Ajustes>(&bytes).ok())
                .filter(|a| a.validar().is_ok()).unwrap_or_default();
            *app.state::<Mutex<Ajustes>>().lock().unwrap() = ajustes.clone();
            ventana.set_size(LogicalSize::new(144 * ajustes.escala, 96 * ajustes.escala))?;
            let ocultar = MenuItem::with_id(app, "ocultar", "Ocultar durante 1 minuto", false, None::<&str>)?;
            let menu = MenuBuilder::new(app)
                .text("mostrar", "Mostrar mascota")
                .item(&ocultar)
                .text("pausa", "Pausar / reanudar")
                .text("preferencias", "Configuraciones…")
                .text("salir", "Salir")
                .build()?;
            if let Some(icono) = app.default_window_icon().cloned() {
                match TrayIconBuilder::new().icon(icono).menu(&menu).tooltip("Mascota").build(app) {
                    Ok(_) => {
                        app.state::<Bandeja>().disponible.store(true, Ordering::Relaxed);
                        ocultar.set_enabled(true)?;
                    },
                    Err(error) => eprintln!("No se pudo crear la bandeja: {error}"),
                }
            }
            app.manage(menu);
            if let (Ok(Some(monitor)), Ok(tamano)) = (ventana.current_monitor(), ventana.outer_size()) {
                let area = monitor.work_area();
                let x = area.position.x + (area.size.width.saturating_sub(tamano.width) / 2) as i32;
                let y = y_suelo(&monitor, tamano.height, ajustes.altura);
                if let Err(error) = ventana.set_position(PhysicalPosition::new(x, y)) {
                    eprintln!("No se pudo posicionar la mascota: {error}");
                }
            }
            ventana.show()?;
            let ventana_cursor = ventana.clone();
            let app_cursor = app.handle().clone();
            std::thread::spawn(move || {
                let mut ignorando = false;
                let mut sobre_mascota = false;
                loop {
                    std::thread::sleep(Duration::from_millis(33));
                    let (Ok(cursor), Ok(posicion), Ok(tamano), Ok(dpi)) = (ventana_cursor.cursor_position(), ventana_cursor.inner_position(), ventana_cursor.inner_size(), ventana_cursor.scale_factor()) else { continue };
                    let zoom = app_cursor.state::<Mutex<Ajustes>>().lock().map(|a| a.escala).unwrap_or(1);
                    // El lienzo CSS se alinea abajo aunque GTK deje la ventana más alta.
                    let escala = dpi * f64::from(zoom);
                    let margen_superior = f64::from(tamano.height) - (96.0 * escala).round();
                    let x = (cursor.x - posicion.x as f64) / escala;
                    let y = (cursor.y - posicion.y as f64 - margen_superior) / escala;
                    let estado = app_cursor.state::<Mutex<Movimiento>>();
                    let Ok(estado) = estado.lock() else { continue };
                    let activo = estado.arrastre.is_none() && !estado.cayendo;
                    let dentro = x >= 0.0 && y >= 0.0 && x < 144.0 && y < 96.0;
                    let (ignorar, hover) = estado.mascara.as_ref().map_or((false, false), |(clic, silueta)| {
                        let toca = |bits: &[u8]| dentro && pixel_opaco(bits, x as usize, y as usize);
                        (estado.arrastre.is_none() && !toca(clic), activo && toca(silueta))
                    });
                    drop(estado);
                    if ignorar != ignorando && ventana_cursor.set_ignore_cursor_events(ignorar).is_ok() { ignorando = ignorar; }
                    if hover != sobre_mascota {
                        sobre_mascota = hover;
                        let _ = ventana_cursor.emit("pet://hover", hover);
                    }
                }
            });
            let app = app.handle().clone();
            std::thread::spawn(move || {
                let mut direccion = 1;
                loop {
                    std::thread::sleep(Duration::from_millis(100));
                    let estado = app.state::<Mutex<Movimiento>>();
                    let caminar = estado.lock().map(|estado| estado.arrastre.is_none() && !estado.cayendo && estado.caminando && estado.ultimo_dibujo.elapsed() < Duration::from_millis(600)).unwrap_or(false);
                    if !caminar { continue; }
                    let (Ok(Some(monitor)), Ok(posicion), Ok(tamano)) = (ventana.current_monitor(), ventana.outer_position(), ventana.outer_size()) else { continue };
                    let area = monitor.work_area();
                    let izquierda = area.position.x;
                    let derecha = izquierda.saturating_add(area.size.width.saturating_sub(tamano.width) as i32);
                    let distancia = (3.0 * monitor.scale_factor()).round().max(1.0) as i32;
                    let (x, nueva_direccion) = avanzar(posicion.x, direccion, izquierda, derecha, distancia);
                    if nueva_direccion != direccion {
                        direccion = nueva_direccion;
                        let _ = ventana.emit("pet://direccion", direccion);
                    }
                    let altura = app.state::<Mutex<Ajustes>>().lock().map(|a| a.altura).unwrap_or(0);
                    let y = y_suelo(&monitor, tamano.height, altura);
                    if let Err(error) = ventana.set_position(PhysicalPosition::new(x, y)) {
                        eprintln!("No se pudo mover la mascota: {error}");
                    }
                }
            });
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("No se pudo iniciar la mascota");
}

#[cfg(test)]
mod tests {
    use super::{avanzar, pixel_opaco, Ajustes};

    #[test]
    fn gira_en_los_limites() {
        assert_eq!(avanzar(20, 1, 0, 100, 3), (23, 1));
        assert_eq!(avanzar(99, 1, 0, 100, 3), (100, -1));
        assert_eq!(avanzar(1, -1, 0, 100, 3), (0, 1));
        assert_eq!(avanzar(0, 1, 0, 0, 3), (0, 1));
    }

    #[test]
    fn mascara_limites_y_bits() {
        let mut mascara = vec![0; 144 * 96 / 8];
        mascara[0] = 1;
        assert!(pixel_opaco(&mascara, 0, 0));
        assert!(!pixel_opaco(&mascara, 1, 0));
        assert!(!pixel_opaco(&mascara, 144, 0));
    }

    #[test]
    fn ajustes_por_defecto_y_validacion() {
        let ajustes: Ajustes = serde_json::from_str("{}").unwrap();
        assert!(ajustes.validar().is_ok());
        assert!(!ajustes.parca);
        let guardados = serde_json::to_string(&Ajustes { parca: true, ..ajustes.clone() }).unwrap();
        assert!(serde_json::from_str::<Ajustes>(&guardados).unwrap().parca);
        assert!(Ajustes { escala: 4, ..ajustes.clone() }.validar().is_err());
        assert!(Ajustes { altura: -1, ..ajustes.clone() }.validar().is_err());
        assert!(Ajustes { actividad: "desconocida".into(), ..ajustes }.validar().is_err());
    }
}
