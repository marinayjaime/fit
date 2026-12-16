/**
 * FIT: guarda los datos de la app en una hoja de cálculo de Google.
 *
 * INSTALACIÓN (paso a paso en docs/PUBLICAR.md):
 * 1. En script.google.com: Nuevo proyecto. Borra lo que haya y pega este archivo entero.
 * 2. Configuración del proyecto > Propiedades de la secuencia de comandos: HOJA_ID con el
 *    identificador de la hoja, lo que va entre /d/ y /edit en su dirección.
 * 3. Implementar > Nueva implementación > Aplicación web.
 *    Ejecutar como: Yo. Quién tiene acceso: Cualquier usuario.
 * 4. Copia la dirección que termina en /exec.
 *
 * Archivo generado con «npm run servidor» a partir de servidor/hoja.ts y src/datos/motor.ts: no lo edites aquí.
 */
var FIT = (function(exports) {
	Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
	// \0@oxc-project+runtime@0.162.0/helpers/esm/typeof.js
	function _typeof(o) {
		"@babel/helpers - typeof";
		return _typeof = "function" == typeof Symbol && "symbol" == typeof Symbol.iterator ? function(o) {
			return typeof o;
		} : function(o) {
			return o && "function" == typeof Symbol && o.constructor === Symbol && o !== Symbol.prototype ? "symbol" : typeof o;
		}, _typeof(o);
	}
	// \0@oxc-project+runtime@0.162.0/helpers/esm/toPrimitive.js
	function toPrimitive(t, e) {
		if ("object" != _typeof(t) || !t) return t;
		var r;
		if ("undefined" != typeof Symbol && void 0 !== (r = t[Symbol.toPrimitive])) {
			var i = r.call(t, e || "default");
			if ("object" != _typeof(i)) return i;
			throw new TypeError("@@toPrimitive must return a primitive value.");
		}
		return ("string" === e ? String : Number)(t);
	}
	// \0@oxc-project+runtime@0.162.0/helpers/esm/toPropertyKey.js
	function toPropertyKey(t) {
		var i = toPrimitive(t, "string");
		return "symbol" == _typeof(i) ? i : i + "";
	}
	// \0@oxc-project+runtime@0.162.0/helpers/esm/defineProperty.js
	function _defineProperty(e, r, t) {
		return (r = toPropertyKey(r)) in e ? Object.defineProperty(e, r, {
			value: t,
			enumerable: !0,
			configurable: !0,
			writable: !0
		}) : e[r] = t, e;
	}
	// src/datos/motor.ts
	var PERSONAS = ["marina", "jaime"];
	var INICIO = "2026-12-21";
	var FECHA = /^\d{4}-\d\d-\d\d$/;
	var dias = (f) => Date.UTC(+f.slice(0, 4), +f.slice(5, 7) - 1, +f.slice(8, 10)) / 864e5;
	var fecha = (v) => typeof v === "string" && FECHA.test(v) && (/* @__PURE__ */ new Date(dias(v) * 864e5)).toISOString().slice(0, 10) === v;
	var lunes = (v) => fecha(v) && (dias(v) + 3) % 7 === 0;
	var instante = (v) => typeof v === "string" && /^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(v);
	var texto = (max = 80, min = 1) => (v) => typeof v === "string" && v.length >= min && v.length <= max;
	var numero = (min, max, entero = false) => (v) => typeof v === "number" && v >= min && v <= max && (!entero || v % 1 === 0);
	var uno = (...xs) => (v) => xs.indexOf(v) >= 0;
	var logico = (v) => typeof v === "boolean";
	var objeto = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
	var lista = (v) => Array.isArray(v);
	var quiza = (r) => (v) => v === null || r(v);
	var id = texto();
	var persona = uno(...PERSONAS);
	var lugar = uno("gimnasio", "casa");
	var comida = uno("desayuno", "comida", "cena");
	var cocina = {
		minutos: numero(10, 180, true),
		presupuesto: objeto,
		modalidad: uno("diario", "lotes", "mixto")
	};
	var rev = numero(1, 1e9, true);
	/** El orden de las columnas es el de la hoja. Las columnas nuevas, siempre al final. */
	var TABLAS = {
		ajustes: {
			de: "persona",
			clave: ["persona"],
			columnas: {
				persona,
				preferencias: objeto
			}
		},
		cuestionarios: {
			de: "persona",
			clave: ["persona"],
			inicial: {
				borrador: null,
				paso: null,
				confirmadas: null,
				confirmado_en: null
			},
			columnas: {
				persona,
				borrador: quiza(objeto),
				paso: quiza(texto()),
				confirmadas: quiza(objeto),
				confirmado_en: quiza(instante)
			}
		},
		planes: {
			de: "persona",
			clave: ["id"],
			columnas: {
				id,
				persona,
				solicitud: id,
				desde: fecha,
				respuestas: objeto,
				creado_en: instante,
				sustituido_en: quiza(instante)
			}
		},
		semanas_entreno: {
			de: "persona",
			clave: ["persona", "semana"],
			columnas: {
				persona,
				semana: lunes,
				modo: uno("habitual", "complicada"),
				objetivo: numero(0, 7, true),
				manual: logico
			}
		},
		sesiones: {
			de: "persona",
			clave: ["id"],
			unicas: [["persona", "fecha"], [
				"persona",
				"semana",
				"orden"
			]],
			columnas: {
				id,
				persona,
				plan_id: quiza(id),
				semana: lunes,
				orden: numero(1, 14, true),
				fecha,
				tipo: uno("fuerza", "complementaria"),
				contenido: objeto,
				estado: uno("planificada", "omitida"),
				manual: logico
			}
		},
		visitas: {
			de: "persona",
			clave: ["id"],
			unicas: [["persona", "sesion_id"]],
			columnas: {
				id,
				persona,
				fecha,
				lugar,
				sesion_id: quiza(id),
				extra: logico
			}
		},
		entrenos: {
			de: "persona",
			clave: ["id"],
			unicas: [["persona", "sesion_id"]],
			columnas: {
				id,
				persona,
				sesion_id: quiza(id),
				fecha,
				version: uno("habitual", "corta"),
				lugar,
				contenido: objeto,
				estado: uno("en-curso", "finalizado"),
				iniciado_en: instante,
				terminado_en: quiza(instante)
			}
		},
		series: {
			de: "persona",
			clave: ["id"],
			unicas: [[
				"entreno_id",
				"clave",
				"ejercicio_id",
				"numero"
			]],
			columnas: {
				id,
				persona,
				entreno_id: id,
				clave: id,
				ejercicio_id: id,
				numero: numero(1, 20, true),
				cantidad: quiza(numero(0, 3600)),
				carga_kg: quiza(numero(0, 1e3)),
				modo_carga: uno("total", "por-mano", "corporal", "banda", "tiempo"),
				por_lado: logico,
				esfuerzo: quiza(numero(1, 10, true)),
				hecha: logico,
				editado_en: instante
			}
		},
		medidas: {
			de: "persona",
			clave: ["id"],
			unicas: [[
				"persona",
				"tipo",
				"fecha"
			]],
			columnas: {
				id,
				persona,
				fecha,
				tipo: uno("peso", "cintura", "cadera", "pecho", "brazo", "muslo"),
				valor: numero(.1, 499.9)
			}
		},
		revisiones: {
			de: "persona",
			clave: ["persona", "semana"],
			columnas: {
				persona,
				semana: lunes,
				energia: quiza(numero(1, 5, true)),
				dificultad: quiza(numero(1, 5, true)),
				nota: texto(500, 0)
			}
		},
		propuestas_menu: {
			de: "persona",
			clave: ["id"],
			columnas: {
				id,
				persona,
				desde: fecha,
				contenido: objeto,
				estado: uno("pendiente", "aplicada", "descartada")
			}
		},
		cocina_preferencias: {
			de: "persona",
			visible: true,
			clave: ["persona"],
			columnas: {
				persona,
				...cocina,
				evitar: quiza(lista)
			}
		},
		cocina_acuerdo: {
			de: "casa",
			clave: ["casa"],
			inicial: { casa: "casa" },
			columnas: {
				casa: uno("casa"),
				...cocina
			}
		},
		menu_comidas: {
			de: "casa",
			clave: ["id"],
			unicas: [["fecha", "tipo"]],
			columnas: {
				id,
				fecha,
				tipo: comida,
				manual: logico,
				nota: texto(200, 0),
				rev
			}
		},
		preparaciones: {
			de: "casa",
			clave: ["id"],
			columnas: {
				id,
				fecha,
				tipo: comida,
				receta_id: id,
				raciones: numero(.01, 40),
				rev
			}
		},
		asignaciones: {
			de: "casa",
			clave: ["id"],
			unicas: [["comida_id", "para"]],
			columnas: {
				id,
				comida_id: id,
				para: persona,
				come: uno("casa", "fuera"),
				preparacion_id: quiza(id),
				raciones: numero(0, 10),
				sustituciones: lista,
				estado: uno("confirmada", "provisional", "por-verificar", "revisar"),
				rev
			}
		},
		compra_articulos: {
			de: "casa",
			clave: ["id"],
			unicas: [["semana", "ingrediente_id"]],
			inicial: {
				ingrediente_id: null,
				nombre: null,
				cantidad_texto: null,
				seccion: "otros",
				estado: "pendiente",
				cubierta: null,
				rev: 1
			},
			columnas: {
				id,
				semana: lunes,
				origen: uno("menu", "manual"),
				ingrediente_id: quiza(id),
				nombre: quiza(texto()),
				cantidad_texto: quiza(texto(40)),
				seccion: id,
				estado: uno("pendiente", "tenemos", "carro"),
				cubierta: quiza(numero(0, 1e8)),
				rev
			}
		},
		compra_ajustes: {
			de: "casa",
			clave: ["semana"],
			columnas: {
				semana: lunes,
				tipos: lista
			}
		},
		recetas_favoritas: {
			de: "casa",
			clave: ["receta_id"],
			columnas: { receta_id: id }
		},
		menu_operaciones: {
			de: "casa",
			clave: ["id"],
			columnas: { id }
		}
	};
	/** Tablas que la app relee juntas: se devuelven con cada cambio. */
	var GRUPOS = [
		[
			"sesiones",
			"semanas_entreno",
			"visitas",
			"entrenos",
			"series"
		],
		[
			"menu_comidas",
			"preparaciones",
			"asignaciones",
			"propuestas_menu"
		],
		["compra_articulos", "compra_ajustes"],
		["cocina_preferencias", "cocina_acuerdo"]
	];
	var fallo = (codigo, mensaje) => {
		throw new Error(`FIT_${codigo}: ${mensaje}`);
	};
	var CAMBIADO = "el menú ha cambiado mientras lo editabas";
	var SESION_CAMBIADA = "una sesión ha cambiado desde la vista previa";
	var tiene = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
	var igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
	var llave = (f, columnas) => JSON.stringify(columnas.map((c) => f[c]));
	/**
	* Una petición de una persona. Trabaja en memoria: si algo falla no se ha escrito nada, y lo que
	* cambia se recoge al final con `cambios()`. Las filas no se modifican: se sustituyen.
	*/
	var Motor = class Motor {
		constructor(yo, entorno, cargar) {
			_defineProperty(this, "tablas", /* @__PURE__ */ new Map());
			_defineProperty(this, "antes", /* @__PURE__ */ new Map());
			_defineProperty(this, "yo", void 0);
			_defineProperty(this, "entorno", void 0);
			_defineProperty(this, "cargar", void 0);
			_defineProperty(this, "funciones", {
				/** Confirma el plan. Repetir la misma solicitud no cambia nada. */
				confirmar_plan: (a) => {
					const ya = this.buscar("planes", (p) => p["solicitud"] === a["p_solicitud"]);
					if (ya) return {
						plan: ya["id"],
						repetida: true
					};
					for (const p of this.mias("planes")) if (p["sustituido_en"] === null && String(p["desde"]) >= String(a["p_desde"])) this.cambiar("planes", p, { sustituido_en: this.entorno.ahora });
					const plan = this.entorno.uuid();
					this.insertar("planes", {
						id: plan,
						solicitud: a["p_solicitud"],
						desde: a["p_desde"],
						respuestas: a["p_respuestas"],
						creado_en: this.entorno.ahora,
						sustituido_en: null
					});
					this.escribirSesiones(plan, a["p_semanas"], a["p_escribir"], a["p_quitar"], false);
					this.guardar("cuestionarios", {
						borrador: null,
						paso: null,
						confirmadas: a["p_respuestas"],
						confirmado_en: this.entorno.ahora
					});
					const k = a["p_cocina"];
					if (k) {
						var _k$evitar;
						const previa = this.buscar("cocina_preferencias", () => true);
						const datos = {
							minutos: k["minutos"],
							presupuesto: k["presupuesto"],
							modalidad: k["modalidad"],
							evitar: (_k$evitar = k["evitar"]) !== null && _k$evitar !== void 0 ? _k$evitar : null
						};
						if (previa) this.cambiar("cocina_preferencias", previa, datos);
						else this.insertar("cocina_preferencias", datos);
					}
					const m = a["p_propuesta"];
					if (m) {
						var _m$contenido;
						for (const x of this.mias("propuestas_menu")) if (x["estado"] === "pendiente") this.cambiar("propuestas_menu", x, { estado: "descartada" });
						this.insertar("propuestas_menu", {
							id: m["id"],
							desde: m["desde"],
							contenido: (_m$contenido = m["contenido"]) !== null && _m$contenido !== void 0 ? _m$contenido : {},
							estado: "pendiente"
						});
					}
					return {
						plan,
						repetida: false
					};
				},
				/** Cambia una sola semana (complicada, o vuelta a la habitual) sin tocar el plan. */
				aplicar_semana: (a) => {
					this.escribirSesiones(null, a["p_semanas"], a["p_escribir"], a["p_quitar"], true);
					return null;
				},
				mover_sesion: (a) => {
					const s = this.sesion(a["p_sesion"]);
					const f = a["p_fecha"];
					if (s["fecha"] === f) return null;
					if (this.completada(s)) fallo("EMPEZADA", "la sesión ya está empezada o hecha");
					if (!fecha(f) || !this.enSuSemana({
						...s,
						fecha: f
					}) || String(f) < this.entorno.hoy) fallo("FECHA", "elige un día pendiente de la misma semana");
					if (this.mias("sesiones").some((o) => o !== s && o["fecha"] === f)) fallo("OCUPADO", "ese día ya tiene una sesión");
					this.mover(s, f);
					return null;
				},
				intercambiar_sesiones: (a) => {
					const x = this.sesion(a["p_a"]), y = this.sesion(a["p_b"]);
					if (x["semana"] !== y["semana"] || String(x["fecha"]) < this.entorno.hoy || String(y["fecha"]) < this.entorno.hoy) fallo("FECHA", "solo se intercambian sesiones pendientes de la misma semana");
					if (this.completada(x) || this.completada(y)) fallo("EMPEZADA", "una de las sesiones ya está empezada o hecha");
					this.cambiar("sesiones", x, {
						fecha: y["fecha"],
						manual: true
					});
					this.cambiar("sesiones", y, {
						fecha: x["fecha"],
						manual: true
					});
					return null;
				},
				omitir_sesion: (a) => {
					const s = this.sesion(a["p_sesion"]);
					if (a["p_omitir"] && this.mias("visitas").some((v) => v["sesion_id"] === s["id"])) fallo("EMPEZADA", "la sesión ya está hecha");
					this.cambiar("sesiones", s, { estado: a["p_omitir"] ? "omitida" : "planificada" });
					return null;
				},
				/**
				* Cada visita cuenta una vez: marcar, finalizar y reintentar llevan siempre a la misma.
				* Con `p_extra` es otra visita real del día; su identificador evita duplicarla al reintentar.
				*/
				marcar_asistencia: (a) => {
					var _a$p_sesion;
					this.marcarAsistencia({
						id: a["p_visita"],
						fecha: a["p_fecha"],
						lugar: a["p_lugar"],
						sesion_id: (_a$p_sesion = a["p_sesion"]) !== null && _a$p_sesion !== void 0 ? _a$p_sesion : null,
						extra: a["p_extra"] === true
					});
					return null;
				},
				/** Corrige fecha, lugar, vínculo o si fue otra visita. El entrenamiento de esa sesión la acompaña. */
				corregir_visita: (a) => {
					var _a$p_sesion2, _this$buscar;
					const sesion = (_a$p_sesion2 = a["p_sesion"]) !== null && _a$p_sesion2 !== void 0 ? _a$p_sesion2 : null, extra = a["p_extra"] === true;
					const v = (_this$buscar = this.buscar("visitas", (x) => x["id"] === a["p_visita"])) !== null && _this$buscar !== void 0 ? _this$buscar : fallo("NO_EXISTE", "no encontramos esa visita");
					const otras = this.mias("visitas").filter((x) => x !== v);
					if (!extra && sesion === null && otras.some((o) => o["fecha"] === a["p_fecha"] && o["lugar"] === a["p_lugar"] && !o["extra"])) fallo("OCUPADO", "ese día ya tiene una visita; si fuiste dos veces, indica que es otra visita");
					if (sesion !== null && otras.some((o) => o["sesion_id"] === sesion)) fallo("OCUPADO", "esa sesión ya está completada con otra visita");
					const s = sesion === null ? null : this.sesion(sesion);
					this.cambiar("visitas", v, {
						fecha: a["p_fecha"],
						lugar: a["p_lugar"],
						sesion_id: sesion,
						extra
					});
					if (s) {
						for (const e of this.mias("entrenos")) if (e["sesion_id"] === sesion) this.cambiar("entrenos", e, {
							fecha: a["p_fecha"],
							lugar: a["p_lugar"]
						});
						if (s["estado"] === "omitida") this.cambiar("sesiones", s, { estado: "planificada" });
					}
					return null;
				},
				iniciar_entreno: (a) => {
					var _a$p_sesion3;
					const sesion = (_a$p_sesion3 = a["p_sesion"]) !== null && _a$p_sesion3 !== void 0 ? _a$p_sesion3 : null;
					if (this.mias("entrenos").some((e) => e["id"] === a["p_id"] || sesion !== null && e["sesion_id"] === sesion)) return null;
					if (sesion !== null) this.sesion(sesion);
					this.insertar("entrenos", {
						id: a["p_id"],
						sesion_id: sesion,
						fecha: a["p_fecha"],
						version: a["p_version"],
						lugar: a["p_lugar"],
						contenido: a["p_contenido"],
						estado: "en-curso",
						iniciado_en: a["p_iniciado"],
						terminado_en: null
					});
					return null;
				},
				finalizar_entreno: (a) => {
					var _this$buscar2, _e$terminado_en;
					const e = (_this$buscar2 = this.buscar("entrenos", (x) => x["id"] === a["p_id"])) !== null && _this$buscar2 !== void 0 ? _this$buscar2 : fallo("NO_EXISTE", "no encontramos ese entrenamiento");
					this.cambiar("entrenos", e, {
						estado: "finalizado",
						terminado_en: (_e$terminado_en = e["terminado_en"]) !== null && _e$terminado_en !== void 0 ? _e$terminado_en : a["p_terminado"]
					});
					this.marcarAsistencia({
						id: a["p_visita"],
						fecha: e["fecha"],
						lugar: e["lugar"],
						sesion_id: e["sesion_id"],
						extra: false
					});
					return null;
				},
				/** Borra el entrenamiento con sus series. La visita, solo si se pide. */
				borrar_entreno: (a) => {
					const e = this.buscar("entrenos", (x) => x["id"] === a["p_id"]);
					if (!e) return null;
					if (a["p_con_visita"]) this.quitar("visitas", (v) => e["sesion_id"] !== null ? v["sesion_id"] === e["sesion_id"] : v["sesion_id"] === null && !v["extra"] && v["fecha"] === e["fecha"] && v["lugar"] === e["lugar"]);
					this.quitar("entrenos", (x) => x["id"] === e["id"]);
					return null;
				},
				/** Cambios del menú compartido: todo o nada, con control de versión por fila. */
				aplicar_menu: (a) => {
					var _x$rev, _x$nota;
					const ops = this.todas("menu_operaciones");
					if (ops.some((o) => o["id"] === a["p_operacion"])) return { repetida: true };
					this.poner("menu_operaciones", ops.slice(-300));
					this.insertar("menu_operaciones", { id: a["p_operacion"] });
					const c = (k) => {
						var _a$p_cambios$k;
						return (_a$p_cambios$k = a["p_cambios"][k]) !== null && _a$p_cambios$k !== void 0 ? _a$p_cambios$k : [];
					};
					for (const x of c("quitarAsignaciones")) this.quitarMenu("asignaciones", x);
					for (const x of c("preparaciones")) this.filaMenu("preparaciones", x, {
						fecha: x["fecha"],
						tipo: x["tipo"],
						receta_id: x["receta"],
						raciones: x["raciones"]
					});
					for (const x of c("comidas")) this.filaMenu("menu_comidas", x, {
						...((_x$rev = x["rev"]) !== null && _x$rev !== void 0 ? _x$rev : null) === null ? {
							fecha: x["fecha"],
							tipo: x["tipo"]
						} : {},
						manual: x["manual"] === true,
						nota: (_x$nota = x["nota"]) !== null && _x$nota !== void 0 ? _x$nota : ""
					});
					for (const x of c("asignaciones")) {
						var _x$preparacion, _x$rev2, _x$sustituciones;
						const lote = (_x$preparacion = x["preparacion"]) !== null && _x$preparacion !== void 0 ? _x$preparacion : null;
						this.filaMenu("asignaciones", x, {
							...((_x$rev2 = x["rev"]) !== null && _x$rev2 !== void 0 ? _x$rev2 : null) === null ? {
								comida_id: x["comida"],
								para: x["para"]
							} : {},
							come: x["come"],
							preparacion_id: lote,
							raciones: x["raciones"],
							sustituciones: (_x$sustituciones = x["sustituciones"]) !== null && _x$sustituciones !== void 0 ? _x$sustituciones : [],
							estado: x["estado"]
						});
						const f = this.buscar("asignaciones", (y) => y["id"] === x["id"]);
						if (!this.todas("menu_comidas").some((m) => m["id"] === f["comida_id"]) || lote !== null && (f["come"] !== "casa" || !this.todas("preparaciones").some((p) => p["id"] === lote))) fallo("CONFLICTO", CAMBIADO);
					}
					for (const x of c("quitarPreparaciones")) this.quitarMenu("preparaciones", x);
					const p = this.buscar("propuestas_menu", (x) => x["id"] === a["p_propuesta"]);
					if (p) this.cambiar("propuestas_menu", p, { estado: "aplicada" });
					return { repetida: false };
				},
				/** Borra lo personal de quien lo pide. Nunca toca el menú ni la compra de casa. */
				borrar_mis_datos: (a) => {
					const ambito = a["p_ambito"];
					const que = ambito === "medidas" ? ["medidas"] : ambito === "entrenos" ? [
						"entrenos",
						"visitas",
						"revisiones"
					] : ambito === "todo" ? [
						"medidas",
						"entrenos",
						"visitas",
						"revisiones",
						"sesiones",
						"semanas_entreno",
						"planes",
						"propuestas_menu",
						"cuestionarios",
						"cocina_preferencias",
						"ajustes"
					] : fallo("AMBITO", "ámbito desconocido");
					for (const t of que) this.quitar(t, () => true);
					return null;
				}
			});
			if (!persona(yo)) fallo("PERSONA", "elige Marina o Jaime");
			this.yo = yo;
			this.entorno = entorno;
			this.cargar = cargar;
		}
		ejecutar(p) {
			if (p.tipo === "leer") return {
				r: null,
				tablas: this.vistas(p.tablas)
			};
			let r = null;
			if (p.tipo === "guardar") this.guardar(p.tabla, p.fila);
			else if (p.tipo === "actualizar") r = this.actualizar(p.tabla, p.cambios, p.filtros);
			else if (p.tipo === "borrar") r = this.borrar(p.tabla, p.filtros);
			else if (p.tipo === "rpc" && tiene(this.funciones, p.nombre)) r = this.funciones[p.nombre](p.args);
			else fallo("PETICION", "operación desconocida");
			this.comprobarUnicas();
			const tocadas = new Set(this.cambios().map((c) => c.tabla));
			for (const g of GRUPOS) if (g.some((t) => tocadas.has(t))) g.forEach((t) => tocadas.add(t));
			tocadas.delete("menu_operaciones");
			return {
				r,
				tablas: this.vistas([...tocadas])
			};
		}
		/** Los registros de «ya aplicado» van al final: si algo se corta a medias, reintentar no lo da por hecho. */
		cambios() {
			const ultimas = ["planes", "menu_operaciones"];
			return [...this.tablas.keys()].filter((t) => this.antes.get(t) !== this.tablas.get(t)).sort((a, b) => ultimas.indexOf(a) - ultimas.indexOf(b)).map((tabla) => ({
				tabla,
				antes: this.antes.get(tabla),
				despues: this.tablas.get(tabla)
			}));
		}
		def(t) {
			return tiene(TABLAS, t) ? TABLAS[t] : fallo("PETICION", "tabla desconocida");
		}
		todas(t) {
			this.def(t);
			if (!this.tablas.has(t)) {
				const x = this.cargar(t);
				this.antes.set(t, x);
				this.tablas.set(t, x);
			}
			return this.tablas.get(t);
		}
		poner(t, filas) {
			this.todas(t);
			this.tablas.set(t, filas);
		}
		/** Las que puede cambiar quien pide: las suyas y las de casa. */
		mias(t) {
			const xs = this.todas(t);
			return this.def(t).de === "persona" ? xs.filter((f) => f["persona"] === this.yo) : xs;
		}
		vistas(ts) {
			return Object.fromEntries(ts.map((t) => [t, this.def(t).visible ? this.todas(t) : this.mias(t)]));
		}
		buscar(t, f) {
			return this.mias(t).filter(f)[0];
		}
		validar(t, f) {
			for (const [c, regla] of Object.entries(this.def(t).columnas)) if (!tiene(f, c) || !regla(f[c])) fallo("VALOR", `revisa el dato «${c}»: falta o está fuera de rango`);
			return f;
		}
		comprobarFecha(t, f, previa) {
			if (t !== "visitas" && t !== "entrenos" || (previa === null || previa === void 0 ? void 0 : previa["fecha"]) === f["fecha"]) return;
			if (String(f["fecha"]) > this.entorno.hoy) fallo("FUTURO", "no se puede registrar una fecha futura");
			if (String(f["fecha"]) < INICIO) fallo("ANTES_INICIO", "el registro empieza con el programa");
		}
		insertar(t, x) {
			const d = this.def(t);
			const f = this.soloColumnas(t, {
				...d.inicial,
				...x,
				...d.de === "persona" ? { persona: this.yo } : {}
			});
			this.validar(t, f);
			this.comprobarFecha(t, f);
			this.poner(t, [...this.todas(t), f]);
			return f;
		}
		soloColumnas(t, x) {
			const columnas = this.def(t).columnas;
			for (const c of Object.keys(x)) if (!tiene(columnas, c)) fallo("PETICION", `columna desconocida: ${c}`);
			return x;
		}
		cambiar(t, f, cambios) {
			const n = {
				...f,
				...this.soloColumnas(t, cambios)
			};
			if (igual(f, n)) return f;
			if (tiene(this.def(t).columnas, "rev")) n["rev"] = Number(f["rev"]) + 1;
			this.validar(t, n);
			this.comprobarFecha(t, n, f);
			this.poner(t, this.todas(t).map((x) => x === f ? n : x));
			return n;
		}
		quitar(t, f) {
			const fuera = new Set(this.mias(t).filter(f));
			if (!fuera.size) return 0;
			this.poner(t, this.todas(t).filter((x) => !fuera.has(x)));
			const ids = new Set([...fuera].map((x) => x["id"]));
			const soltar = (en, columna) => {
				for (const x of this.mias(en)) if (ids.has(x[columna])) this.cambiar(en, x, { [columna]: null });
			};
			if (t === "sesiones") {
				soltar("visitas", "sesion_id");
				soltar("entrenos", "sesion_id");
			}
			if (t === "planes") soltar("sesiones", "plan_id");
			if (t === "entrenos") this.quitar("series", (x) => ids.has(x["entreno_id"]));
			return fuera.size;
		}
		comprobarUnicas() {
			for (const { tabla, despues } of this.cambios()) {
				var _d$unicas;
				const d = this.def(tabla);
				for (const columnas of [d.clave, ...(_d$unicas = d.unicas) !== null && _d$unicas !== void 0 ? _d$unicas : []]) {
					const vistas = /* @__PURE__ */ new Set();
					for (const f of despues) {
						if (columnas.some((c) => f[c] === null)) continue;
						const k = llave(f, columnas);
						if (vistas.has(k)) fallo("CONFLICTO", tabla === "sesiones" ? "dos sesiones coinciden en el mismo día" : "ya había un registro igual");
						vistas.add(k);
					}
				}
			}
		}
		guardar(t, fila) {
			if (Motor.GUARDABLES.indexOf(t) < 0) fallo("PETICION", "esa tabla no se guarda así");
			const d = this.def(t);
			const f = {
				...d.inicial,
				...fila,
				...d.de === "persona" ? { persona: this.yo } : {}
			};
			const previa = this.buscar(t, (x) => llave(x, d.clave) === llave(f, d.clave));
			if (t === "series") {
				if (!this.buscar("entrenos", (e) => e["id"] === f["entreno_id"])) fallo("NO_EXISTE", "ese entrenamiento ya no existe");
				if (previa && String(f["editado_en"]) < String(previa["editado_en"])) return;
			}
			if (previa) this.cambiar(t, previa, fila);
			else this.insertar(t, f);
		}
		actualizar(t, cambios, filtros) {
			const permitidas = {
				entrenos: ["contenido"],
				compra_articulos: ["estado", "cubierta"],
				propuestas_menu: ["estado"]
			};
			if (!tiene(permitidas, t) || Object.keys(cambios).some((c) => permitidas[t].indexOf(c) < 0)) fallo("PETICION", "ese cambio no se hace así");
			const xs = this.mias(t).filter(this.filtro(t, filtros));
			xs.forEach((f) => this.cambiar(t, f, cambios));
			return xs.length;
		}
		borrar(t, filtros) {
			if ([
				"visitas",
				"series",
				"medidas",
				"compra_articulos",
				"recetas_favoritas"
			].indexOf(t) < 0) fallo("PETICION", "esa tabla no se borra así");
			return this.quitar(t, this.filtro(t, filtros));
		}
		/** Exige al menos un filtro: una petición incompleta no puede vaciar una tabla. */
		filtro(t, filtros) {
			const ks = Object.keys(this.soloColumnas(t, filtros));
			if (!ks.length) fallo("PETICION", "falta indicar qué fila");
			return (f) => ks.every((k) => f[k] === filtros[k]);
		}
		completada(s) {
			return [...this.mias("visitas"), ...this.mias("entrenos")].some((x) => x["sesion_id"] === s["id"]);
		}
		/** Pasada, movida a mano, omitida, empezada o hecha: no se sobrescribe. */
		protegida(s) {
			return s["manual"] === true || s["estado"] === "omitida" || String(s["fecha"]) < this.entorno.hoy || this.completada(s);
		}
		sesion(x) {
			var _this$buscar3;
			return (_this$buscar3 = this.buscar("sesiones", (s) => s["id"] === x)) !== null && _this$buscar3 !== void 0 ? _this$buscar3 : fallo("NO_EXISTE", "no encontramos esa sesión");
		}
		enSuSemana(s) {
			const d = dias(String(s["fecha"])) - dias(String(s["semana"]));
			return d >= 0 && d <= 6;
		}
		escribirSesiones(plan, semanas, escribir, quitar, manual) {
			if (this.mias("sesiones").some((s) => quitar.indexOf(s["id"]) >= 0 && this.protegida(s))) fallo("CONFLICTO", SESION_CAMBIADA);
			this.quitar("sesiones", (s) => quitar.indexOf(s["id"]) >= 0);
			for (const x of escribir) {
				const datos = {
					orden: x["orden"],
					fecha: x["fecha"],
					tipo: x["tipo"],
					contenido: x["contenido"]
				};
				const s = this.buscar("sesiones", (y) => y["id"] === x["id"]);
				if (s && this.protegida(s)) fallo("CONFLICTO", SESION_CAMBIADA);
				const n = s ? this.cambiar("sesiones", s, {
					...datos,
					plan_id: plan !== null && plan !== void 0 ? plan : s["plan_id"]
				}) : this.insertar("sesiones", {
					id: x["id"],
					semana: x["semana"],
					plan_id: plan,
					estado: "planificada",
					manual: false,
					...datos
				});
				if (!this.enSuSemana(n)) fallo("FECHA", "la sesión no cae en su semana");
			}
			for (const y of semanas) {
				const datos = {
					modo: y["modo"],
					objetivo: y["objetivo"],
					manual: manual && y["modo"] === "complicada"
				};
				const w = this.buscar("semanas_entreno", (z) => z["semana"] === y["semana"]);
				if (w) this.cambiar("semanas_entreno", w, datos);
				else this.insertar("semanas_entreno", {
					semana: y["semana"],
					...datos
				});
			}
		}
		mover(s, f) {
			this.cambiar("sesiones", s, {
				fecha: f,
				manual: true,
				estado: "planificada"
			});
		}
		marcarAsistencia(v) {
			const xs = this.mias("visitas");
			const sesion = v["sesion_id"];
			if (xs.some((x) => x["id"] === v["id"])) return;
			if (sesion !== null) {
				const s = this.sesion(sesion);
				if (xs.some((x) => x["sesion_id"] === sesion)) return;
				if (s["estado"] === "omitida") this.cambiar("sesiones", s, { estado: "planificada" });
			}
			if (!v["extra"]) {
				const mismas = xs.filter((x) => x["fecha"] === v["fecha"] && x["lugar"] === v["lugar"] && !x["extra"]);
				const libre = mismas.filter((x) => x["sesion_id"] === null)[0];
				if (libre && sesion !== null) {
					this.cambiar("visitas", libre, { sesion_id: sesion });
					return;
				}
				if (sesion === null && mismas.length) return;
			}
			this.insertar("visitas", v);
		}
		/** Nadie confirma por otra persona: si alguien cambia su ración, queda pendiente de que la revise. */
		cuidar(n, a) {
			if (n["para"] === this.yo) return n["estado"];
			if (!a) return "provisional";
			const toca = (x) => [
				x["come"],
				x["preparacion_id"],
				x["raciones"],
				x["sustituciones"]
			];
			if (!igual(toca(n), toca(a))) return a["estado"] === "provisional" ? "provisional" : "revisar";
			return n["estado"] === "revisar" ? "revisar" : a["estado"];
		}
		/** Cambia o añade una fila del menú, solo si nadie la ha tocado desde que se leyó. */
		filaMenu(t, x, datos) {
			var _x$rev3;
			const f = this.buscar(t, (y) => y["id"] === x["id"]);
			if (((_x$rev3 = x["rev"]) !== null && _x$rev3 !== void 0 ? _x$rev3 : null) === null) {
				var _this$def$unicas;
				const nueva = {
					id: x["id"],
					...datos,
					rev: 1
				};
				const otra = (_this$def$unicas = this.def(t).unicas) === null || _this$def$unicas === void 0 ? void 0 : _this$def$unicas.some((c) => this.todas(t).some((y) => llave(y, c) === llave(nueva, c)));
				if (f || otra) fallo("CONFLICTO", CAMBIADO);
				this.insertar(t, t === "asignaciones" ? {
					...nueva,
					estado: this.cuidar(nueva)
				} : nueva);
				return;
			}
			if (!f || f["rev"] !== x["rev"]) return fallo("CONFLICTO", CAMBIADO);
			if (t === "asignaciones") this.cambiar(t, f, {
				...datos,
				estado: this.cuidar({
					...f,
					...datos
				}, f)
			});
			else this.cambiar(t, f, datos);
			if (t === "preparaciones" && datos["receta_id"] !== f["receta_id"]) {
				for (const a of this.todas("asignaciones")) if (a["preparacion_id"] === f["id"] && a["para"] !== this.yo && (a["estado"] === "confirmada" || a["estado"] === "por-verificar")) this.cambiar("asignaciones", a, { estado: "revisar" });
			}
		}
		quitarMenu(t, x) {
			const f = this.buscar(t, (y) => y["id"] === x["id"]);
			if (!f || f["rev"] !== x["rev"] || t === "preparaciones" && this.todas("asignaciones").some((a) => a["preparacion_id"] === f["id"])) fallo("CONFLICTO", CAMBIADO);
			this.quitar(t, (y) => y === f);
		}
	};
	_defineProperty(Motor, "GUARDABLES", [
		"ajustes",
		"cuestionarios",
		"series",
		"medidas",
		"revisiones",
		"cocina_acuerdo",
		"compra_articulos",
		"compra_ajustes",
		"recetas_favoritas"
	]);
	// servidor/hoja.ts
	/**
	* Script de Google: recibe las peticiones de FIT y las guarda en la hoja de cálculo, una pestaña por tabla.
	* No se edita en Google: se genera `google-apps-script.gs` con `npm run servidor` y se pega entero.
	*/
	var CELDA_MAXIMA = 5e4;
	var columnasDe = (tabla) => Object.keys(TABLAS[tabla].columnas);
	/** Texto que una hoja no puede tomar por número, fecha ni fórmula, y que tampoco se confunde con JSON. */
	var LLANO = /^(\p{L}[^]*|\d{4}-\d\d-\d\d(T[\d:.]+Z)?|[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12})$/u;
	var llano = (v) => LLANO.test(v) && [
		"true",
		"false",
		"null"
	].indexOf(v) < 0 && v === v.trim();
	/** Todo se guarda como texto: lo llano tal cual, lo demás en JSON y lo vacío en blanco. */
	function aCelda(v) {
		if (v === null || v === void 0) return "";
		const t = typeof v === "string" && llano(v) ? v : JSON.stringify(v);
		if (t.length > CELDA_MAXIMA) throw new Error("FIT_LARGO: ese dato no cabe en la hoja");
		return t;
	}
	var deCelda = (t) => t === "" ? null : llano(t) ? t : JSON.parse(t);
	/**
	* Propiedades del script (Configuración del proyecto → Propiedades de la secuencia de comandos):
	* - HOJA_ID: qué hoja de cálculo se usa.
	* - FECHA_DE_PRUEBA (AAAA-MM-DD): solo para ensayar con una hoja de pruebas. Sin ella, la fecha real.
	*/
	function configuracion() {
		var _p$HOJA_ID, _p$FECHA_DE_PRUEBA;
		const p = PropertiesService.getScriptProperties().getProperties();
		const hoja = ((_p$HOJA_ID = p["HOJA_ID"]) !== null && _p$HOJA_ID !== void 0 ? _p$HOJA_ID : "").trim();
		const fechaDePrueba = ((_p$FECHA_DE_PRUEBA = p["FECHA_DE_PRUEBA"]) !== null && _p$FECHA_DE_PRUEBA !== void 0 ? _p$FECHA_DE_PRUEBA : "").trim() || null;
		if (!/^[\w-]{20,}$/.test(hoja)) throw new Error("FIT_CONFIG: falta HOJA_ID en las propiedades del script, o no es el identificador de una hoja");
		if (fechaDePrueba && !/^\d{4}-\d\d-\d\d$/.test(fechaDePrueba)) throw new Error("FIT_CONFIG: FECHA_DE_PRUEBA tiene que ser AAAA-MM-DD");
		return {
			hoja,
			fechaDePrueba
		};
	}
	var Almacen = class {
		constructor(libro) {
			_defineProperty(this, "libro", void 0);
			_defineProperty(
				this,
				/** En qué fila de la hoja está cada dato leído. */
				"sitio",
				/* @__PURE__ */ new Map()
			);
			_defineProperty(this, "leer", (tabla) => {
				const hoja = this.libro.getSheetByName(tabla);
				const ultima = hoja ? hoja.getLastRow() : 0;
				if (!hoja || !ultima) return [];
				const columnas = columnasDe(tabla);
				const [cabecera, ...celdas] = hoja.getRange(1, 1, ultima, Math.min(columnas.length, hoja.getMaxColumns())).getDisplayValues();
				if (cabecera.some((c, i) => c !== "" && c !== columnas[i]) || cabecera[0] === "") throw new Error(`FIT_HOJA: la primera fila de la pestaña «${tabla}» no es la que espera FIT`);
				const filas = [];
				celdas.forEach((xs, i) => {
					if (xs.every((x) => x === "")) return;
					const f = {};
					columnas.forEach((c, k) => {
						try {
							var _xs$k;
							f[c] = deCelda((_xs$k = xs[k]) !== null && _xs$k !== void 0 ? _xs$k : "");
						} catch {
							throw new Error(`FIT_HOJA: no se entiende la fila ${i + 2} de la pestaña «${tabla}»`);
						}
					});
					this.sitio.set(f, i + 2);
					filas.push(f);
				});
				return filas;
			});
			this.libro = libro;
		}
		escribir({ tabla, antes, despues }) {
			const columnas = columnasDe(tabla);
			const celdas = (f) => columnas.map((c) => aCelda(f[c]));
			const hoja = this.preparar(tabla, columnas);
			const poner = (fila, xs) => {
				const faltan = fila + xs.length - 1 - hoja.getMaxRows();
				if (faltan > 0) hoja.insertRowsAfter(hoja.getMaxRows(), faltan + 100);
				hoja.getRange(fila, 1, xs.length, columnas.length).setNumberFormat("@").setValues(xs);
			};
			const ultima = Math.max(1, ...antes.map((f) => this.sitio.get(f)));
			const clave = (f) => JSON.stringify(TABLAS[tabla].clave.map((c) => f[c]));
			const previas = new Map(antes.map((f) => [clave(f), f]));
			const quedan = new Set(despues.map(clave));
			if (antes.some((f) => !quedan.has(clave(f)))) {
				const xs = despues.map(celdas);
				while (xs.length < ultima - 1) xs.push(columnas.map(() => ""));
				if (xs.length) poner(2, xs);
				return;
			}
			const nuevas = [];
			for (const f of despues) {
				const previa = previas.get(clave(f));
				if (!previa) nuevas.push(celdas(f));
				else if (previa !== f) poner(this.sitio.get(previa), [celdas(f)]);
			}
			if (nuevas.length) poner(ultima + 1, nuevas);
		}
		preparar(tabla, columnas) {
			var _this$libro$getSheetB;
			const hoja = (_this$libro$getSheetB = this.libro.getSheetByName(tabla)) !== null && _this$libro$getSheetB !== void 0 ? _this$libro$getSheetB : this.libro.insertSheet(tabla);
			const faltan = columnas.length - hoja.getMaxColumns();
			if (faltan > 0) hoja.insertColumnsAfter(hoja.getMaxColumns(), faltan);
			const cabecera = hoja.getRange(1, 1, 1, columnas.length);
			if (cabecera.getDisplayValues()[0].some((c, i) => c !== columnas[i])) {
				cabecera.setNumberFormat("@").setValues([columnas]).setFontWeight("bold");
				hoja.setFrozenRows(1);
			}
			return hoja;
		}
	};
	var responder = (x) => ContentService.createTextOutput(JSON.stringify(x)).setMimeType(ContentService.MimeType.JSON);
	var mensajeDe = (e) => {
		var _e$message;
		return String((_e$message = e === null || e === void 0 ? void 0 : e.message) !== null && _e$message !== void 0 ? _e$message : e);
	};
	/** Para comprobar en el navegador que el script está publicado y llega a la hoja. No enseña ningún dato. */
	function doGet() {
		try {
			const { hoja, fechaDePrueba } = configuracion();
			try {
				SpreadsheetApp.openById(hoja);
			} catch {
				throw new Error("FIT_CONFIG: no se puede abrir la hoja de HOJA_ID; revisa el identificador y que la cuenta del script tenga acceso");
			}
			return responder({
				ok: true,
				app: "FIT",
				...fechaDePrueba ? { fechaDePrueba } : {}
			});
		} catch (e) {
			return responder({
				ok: false,
				app: "FIT",
				error: mensajeDe(e)
			});
		}
	}
	function doPost(e) {
		let cerrojo = null;
		let enHoja = false;
		const conHoja = (f) => {
			enHoja = true;
			const x = f();
			enHoja = false;
			return x;
		};
		try {
			var _e$postData$contents, _e$postData;
			const { persona, peticion } = JSON.parse((_e$postData$contents = (_e$postData = e.postData) === null || _e$postData === void 0 ? void 0 : _e$postData.contents) !== null && _e$postData$contents !== void 0 ? _e$postData$contents : "");
			if (peticion.tipo !== "leer") {
				const c = LockService.getScriptLock();
				if (!c.tryLock(25e3)) return responder({
					ok: false,
					reintentar: true,
					error: "ocupado"
				});
				cerrojo = c;
			}
			const { hoja, fechaDePrueba } = configuracion();
			const almacen = conHoja(() => new Almacen(SpreadsheetApp.openById(hoja)));
			const d = /* @__PURE__ */ new Date();
			const motor = new Motor(persona, {
				hoy: fechaDePrueba !== null && fechaDePrueba !== void 0 ? fechaDePrueba : Utilities.formatDate(d, "Europe/Madrid", "yyyy-MM-dd"),
				ahora: d.toISOString(),
				uuid: () => Utilities.getUuid()
			}, (t) => conHoja(() => almacen.leer(t)));
			const x = motor.ejecutar(peticion);
			conHoja(() => {
				for (const c of motor.cambios()) almacen.escribir(c);
				if (cerrojo) SpreadsheetApp.flush();
			});
			return responder({
				ok: true,
				...x
			});
		} catch (error) {
			const mensaje = mensajeDe(error);
			return responder({
				ok: false,
				reintentar: enHoja && !/^FIT_/.test(mensaje),
				error: mensaje
			});
		} finally {
			if (cerrojo) cerrojo.releaseLock();
		}
	}
	exports.aCelda = aCelda;
	exports.deCelda = deCelda;
	exports.doGet = doGet;
	exports.doPost = doPost;
	return exports;
})({});
function doGet() { return FIT.doGet(); }
function doPost(e) { return FIT.doPost(e); }
