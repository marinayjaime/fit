/** Posturas y equipo de cada ejercicio. Coordenadas en un lienzo de 320 × 220 con el suelo en y = 200. */
import {
  COLOR, aro, bandaElastica, cable, caja, disco, flecha, flechaRecta, linea, mancuerna, mas, polea, trazo,
  type Articulaciones, type Musculo, type P, type Pose,
} from './maniqui.ts'

export interface Capas {
  /** Detrás de todo el cuerpo. */
  detras?: string
  /** Delante de torso y piernas, detrás del brazo cercano. */
  medio?: string
  /** Delante de todo. */
  delante?: string
}

export interface Figura {
  k: number
  poses: [Pose, Pose]
  musculos: Musculo[]
  equipo?: (j: Articulaciones, i: 0 | 1) => Capas
  /** Recorrido, dibujado en la segunda imagen. `a` = inicial, `b` = final. */
  recorrido: (a: Articulaciones, b: Articulaciones) => string
}

const T = COLOR.equipo
const TC = COLOR.equipoClaro

/** Flecha paralela al desplazamiento de una articulación, apartada `sep` px. */
function paralela(a: P, b: P, sep: P): string {
  return flechaRecta(mas(a, sep[0], sep[1]), mas(b, sep[0], sep[1]))
}

const silla = (x: number, yAsiento: number, w = 48, respaldo = 52) =>
  linea([x + 3, yAsiento + 4], [x + 3, 199], 4) +
  linea([x + w - 4, yAsiento + 4], [x + w - 4, 199], 4) +
  linea([x + 2, yAsiento + 2], [x - 5, yAsiento - respaldo], 5) +
  caja(x - 2, yAsiento, w + 4, 8, T, 3)

const banco = (x: number, y: number, w: number) =>
  linea([x + 14, y + 8], [x + 14, 199], 5) +
  linea([x + w - 14, y + 8], [x + w - 14, 199], 5) +
  linea([x + 4, 199], [x + 24, 199], 4) +
  linea([x + w - 24, 199], [x + w - 4, 199], 4) +
  caja(x, y, w, 10, TC, 4) +
  caja(x, y + 7, w, 4, T, 2)

const torreCable = (x: number, yPolea: number, yTecho = 18, dx = -9) =>
  caja(x - 9, yTecho, 18, 199 - yTecho, TC, 3) +
  linea([x - 9, yTecho + 2], [x - 9, 199], 3) +
  linea([x + 9, yTecho + 2], [x + 9, 199], 3) +
  caja(x - 7, 140, 14, 42, T, 2) +
  linea([x - 5, 150], [x + 5, 150], 1.5, TC) +
  linea([x - 5, 160], [x + 5, 160], 1.5, TC) +
  linea([x - 5, 170], [x + 5, 170], 1.5, TC) +
  polea([x + dx, yPolea])

export const FIGURAS: Record<string, Figura> = {
  // ───────────── Rodilla ─────────────
  'prensa-piernas': {
    k: 1.2,
    musculos: ['cuadriceps', 'gluteo'],
    poses: [
      { cadera: [108, 152], torso: 118, cabeza: 108, manoC: [112, 158], pieC: [166, 130], pieL: [166, 120], puntaC: 84 },
      { cadera: [108, 152], torso: 118, cabeza: 108, manoC: [112, 158], pieC: [192, 130], pieL: [192, 120], puntaC: 84 },
    ],
    equipo: (j) => {
      const x = j.pieC[0] + 7
      return {
        detras:
          linea([52, 198], [276, 198], 6) +
          linea([112, 176], [112, 198], 6) +
          linea([112, 172], [262, 172], 5, TC) +
          linea([262, 172], [262, 198], 5) +
          linea([88, 166], [58, 86], 9) +
          caja(84, 164, 56, 9, T, 4) +
          caja(x + 5, 122, 34, 9, T, 2) +
          caja(x + 10, 131, 24, 38, T, 3) +
          caja(x, 88, 7, 78, T, 3),
        medio: linea([110, 154], [120, 172], 5),
      }
    },
    recorrido: (a, b) => paralela(a.pieC, b.pieC, [-8, -58]),
  },
  'sentadilla-banco': {
    k: 1.1,
    musculos: ['cuadriceps', 'gluteo'],
    poses: [
      { cadera: [146, 113], torso: 88, manoC: [204, 74], manoL: [206, 73], pieC: [150, 194.5], pieL: [158, 194.5] },
      { cadera: [112, 151], torso: 62, cabeza: 72, manoC: [191, 93], manoL: [193, 92], pieC: [150, 194.5], pieL: [158, 194.5] },
    ],
    equipo: () => ({ detras: silla(84, 163, 46, 54) }),
    recorrido: () => flechaRecta([232, 92], [232, 146]),
  },
  'sentadilla-goblet': {
    k: 1.1,
    musculos: ['cuadriceps', 'gluteo'],
    poses: [
      { cadera: [146, 113], torso: 88, manoC: [171, 80], manoL: [175, 80], pieC: [150, 194.5], pieL: [157, 194.5] },
      { cadera: [118, 161], torso: 64, cabeza: 74, manoC: [166, 125], manoL: [170, 125], pieC: [150, 194.5], pieL: [157, 194.5] },
    ],
    equipo: (j) => ({ medio: mancuerna(mas(j.manoC, 4, 9), 'v', 0.95) }),
    recorrido: () => flechaRecta([214, 84], [214, 140]),
  },
  'step-up': {
    k: 1.05,
    musculos: ['cuadriceps', 'gluteo'],
    poses: [
      { cadera: [134, 119], torso: 80, manoC: [134, 124], manoL: [156, 118], pieC: [176, 163], pieL: [122, 194.5], rodillaC: 1 },
      { cadera: [176, 85], torso: 88, manoC: [172, 92], manoL: [190, 88], pieC: [178, 163], pieL: [186, 163] },
    ],
    equipo: () => ({ detras: caja(158, 168, 76, 32, TC, 3) + trazo([[158, 169], [234, 169]], 4) + trazo([[160, 170], [160, 198], [232, 198], [232, 170]], 3) }),
    recorrido: () => flecha([96, 118], [96, 70], [136, 52]),
  },
  'zancada-atras': {
    k: 1.1,
    musculos: ['cuadriceps', 'gluteo'],
    poses: [
      { cadera: [174, 113], torso: 90, manoC: [177, 106], manoL: [184, 104], pieC: [176, 194.5], pieL: [184, 194.5], codoC: -1 },
      { cadera: [142, 147], torso: 84, manoC: [146, 141], manoL: [154, 138], pieC: [184, 194.5], pieL: [92, 187], puntaL: -62 },
    ],
    recorrido: () => flecha([122, 118], [84, 122], [70, 160]),
  },

  // ───────────── Bisagra ─────────────
  'puente-gluteos': {
    k: 1.3,
    musculos: ['gluteo', 'isquios'],
    poses: [
      { cadera: [162, 187], torso: 180, cabeza: 180, manoC: [170, 193], manoL: [174, 192], codoC: -1, pieC: [224, 193.5], pieL: [232, 193.5] },
      { cadera: [158, 163], torso: 203, cabeza: 176, mira: 86, manoC: [171, 193], manoL: [175, 192], codoC: -1, pieC: [218, 193.5], pieL: [226, 193.5] },
    ],
    equipo: () => ({ detras: caja(44, 198, 206, 4, T, 2) }),
    recorrido: () => flechaRecta([150, 138], [150, 106]),
  },
  'peso-muerto-mancuernas': {
    k: 1.1,
    musculos: ['isquios', 'gluteo'],
    poses: [
      { cadera: [146, 113], torso: 88, manoC: [160, 117], manoL: [166, 116], pieC: [150, 194.5], pieL: [155, 194.5], codoC: -1 },
      { cadera: [116, 122], torso: 22, cabeza: 24, manoC: [164, 160], manoL: [170, 159], pieC: [150, 194.5], pieL: [155, 194.5], codoC: -1 },
    ],
    equipo: (j) => ({ medio: mancuerna(j.manoL, 'o', 0.9), delante: mancuerna(j.manoC, 'o', 1) }),
    recorrido: () => flechaRecta([112, 92], [70, 106]),
  },
  'curl-femoral-maquina': {
    k: 1.2,
    musculos: ['isquios'],
    poses: [
      { cadera: [118, 124], torso: 102, manoC: [140, 112], pieC: [206, 138], pieL: [208, 137], puntaC: 62 },
      { cadera: [118, 124], torso: 102, manoC: [140, 112], pieC: [150, 165], pieL: [156, 166], puntaC: -8 },
    ],
    equipo: (j, i) => {
      const eje = j.rodillaC
      const rod: P = i === 0 ? [200, 148] : [139, 160]
      return {
        detras:
          linea([70, 198], [216, 198], 6) +
          linea([112, 146], [112, 198], 7) +
          linea([100, 132], [84, 52], 10) +
          caja(94, 136, 58, 10, T, 4) +
          linea([112, 170], [eje[0], eje[1] + 2], 5, TC) +
          trazo([eje, [rod[0] + (i === 0 ? 2 : 0), rod[1]]], 4),
        medio: disco(rod, 8) + disco(rod, 3, TC) + linea([140, 112], [140, 134], 4),
        delante: caja(147, 101, 22, 11, T, 5) + linea([158, 101], [158, 92], 4),
      }
    },
    recorrido: () => flecha([232, 146], [226, 186], [178, 186]),
  },
  'hip-thrust': {
    k: 1.2,
    musculos: ['gluteo', 'isquios'],
    poses: [
      { cadera: [148, 180], torso: 138, cabeza: 120, mira: 24, manoC: [152, 161], manoL: [158, 162], codoC: -1, pieC: [206, 194], pieL: [214, 194] },
      { cadera: [162, 148], torso: 180, cabeza: 158, mira: 62, manoC: [160, 134], manoL: [166, 135], codoC: 1, pieC: [208, 194], pieL: [216, 194], escBrazoC: [0.95, 0.95] },
    ],
    equipo: (j) => ({ detras: banco(54, 160, 60), medio: mancuerna(mas(j.cadera, 6, -18), 'o', 1.15) }),
    recorrido: () => flecha([186, 104], [186, 92], [186, 70]),
  },

  // ───────────── Empuje horizontal ─────────────
  'press-pecho-maquina': {
    k: 1.15,
    musculos: ['pecho', 'triceps'],
    poses: [
      { cadera: [114, 148], torso: 96, manoC: [136, 106], manoL: [141, 104], pieC: [160, 194], pieL: [168, 194], escBrazoC: [0.9, 0.95] },
      { cadera: [114, 148], torso: 96, manoC: [165, 104], manoL: [170, 102], pieC: [160, 194], pieL: [168, 194] },
    ],
    equipo: (j) => {
      const m = j.manoC
      return {
        detras:
          linea([62, 198], [196, 198], 6) +
          linea([72, 198], [72, 30], 7) +
          linea([72, 30], [128, 30], 7) +
          linea([88, 152], [88, 76], 11) +
          caja(84, 160, 58, 10, T, 4) +
          linea([112, 168], [112, 198], 6) +
          caja(60, 118, 24, 56, TC, 3) +
          linea([128, 32], mas(m, 6, -22), 5, TC),
        medio: linea([128, 32], mas(m, 1, -14), 5) + linea(mas(m, 1, -14), mas(m, 1, 14), 5),
      }
    },
    recorrido: (a, b) => flechaRecta(mas(a.manoC, 8, 30), mas(b.manoC, 14, 30)),
  },
  'flexion-inclinada': {
    k: 1.15,
    musculos: ['pecho', 'triceps'],
    poses: [
      { cadera: [146, 133], torso: 45, cabeza: 42, manoC: [222, 138], manoL: [228, 138], pieC: [86, 189], pieL: [92, 189], puntaC: -36, rodillaC: 1 },
      { cadera: [158, 146], torso: 33, cabeza: 32, manoC: [222, 138], manoL: [228, 138], pieC: [86, 189], pieL: [92, 189], puntaC: -44, rodillaC: 1 },
    ],
    equipo: () => ({ detras: caja(206, 142, 78, 9, T, 3) + caja(212, 151, 66, 49, TC, 2) + linea([245, 154], [245, 197], 2) }),
    recorrido: () => flechaRecta([160, 64], [178, 88]),
  },
  'press-mancuernas-banco': {
    k: 1.2,
    musculos: ['pecho', 'triceps'],
    poses: [
      { cadera: [172, 140], torso: 180, manoC: [138, 110], manoL: [144, 108], codoC: -1, pieC: [218, 194], pieL: [226, 194], escBrazoC: [0.62, 0.95] },
      { cadera: [172, 140], torso: 180, manoC: [118, 79], manoL: [124, 78], codoC: 1, pieC: [218, 194], pieL: [226, 194] },
    ],
    equipo: (j) => ({ detras: banco(74, 152, 118) + mancuerna(j.manoL, 'o', 0.95), delante: mancuerna(j.manoC, 'o', 1.05) }),
    recorrido: () => flechaRecta([94, 112], [94, 74]),
  },

  // ───────────── Empuje vertical ─────────────
  'press-hombro-mancuernas': {
    k: 1.1,
    musculos: ['hombro', 'triceps'],
    poses: [
      { cadera: [134, 152], torso: 90, manoC: [146, 88], manoL: [154, 87], codoC: -1, pieC: [182, 194], pieL: [190, 194], escBrazoC: [0.6, 0.95] },
      { cadera: [134, 152], torso: 90, manoC: [140, 46], manoL: [150, 46], codoC: -1, pieC: [182, 194], pieL: [190, 194] },
    ],
    equipo: (j) => ({
      detras: banco(100, 164, 68) + linea([112, 164], [112, 100], 9) + mancuerna(j.manoL, 'o', 0.9),
      delante: mancuerna(j.manoC, 'o', 1),
    }),
    recorrido: () => flechaRecta([182, 92], [182, 46]),
  },
  'press-hombro-maquina': {
    k: 1.05,
    musculos: ['hombro', 'triceps'],
    poses: [
      { cadera: [140, 152], torso: 92, manoC: [158, 94], manoL: [165, 93], codoC: -1, pieC: [186, 194], pieL: [194, 194], escBrazoC: [0.7, 0.9] },
      { cadera: [140, 152], torso: 92, manoC: [152, 53], manoL: [159, 52], codoC: -1, pieC: [186, 194], pieL: [194, 194] },
    ],
    equipo: (j) => {
      const m = j.manoC
      return {
        detras:
          linea([72, 198], [212, 198], 6) +
          linea([82, 198], [82, 26], 7) +
          caja(70, 110, 24, 62, TC, 3) +
          linea([118, 158], [116, 78], 11) +
          caja(112, 163, 56, 10, T, 4) +
          linea([138, 172], [138, 198], 6) +
          linea([82, 96], mas(m, -18, 0), 5, TC),
        medio: linea([82, 96], mas(m, -16, 2), 5) + linea(mas(m, -16, 2), mas(m, 12, 0), 5),
      }
    },
    recorrido: () => flechaRecta([192, 98], [192, 54]),
  },

  // ───────────── Tracción horizontal ─────────────
  'remo-polea': {
    k: 1.15,
    musculos: ['espalda'],
    poses: [
      { cadera: [110, 150], torso: 84, manoC: [170, 112], manoL: [172, 110], pieC: [186, 160], pieL: [186, 153], puntaC: 72 },
      { cadera: [110, 150], torso: 94, manoC: [130, 130], manoL: [133, 128], pieC: [186, 160], pieL: [186, 153], puntaC: 72 },
    ],
    equipo: (j) => ({
      detras:
        torreCable(278, 126, 60) +
        linea([66, 198], [278, 198], 6) +
        linea([104, 172], [104, 198], 6) +
        caja(74, 162, 72, 10, T, 4) +
        linea([190, 198], [200, 136], 6) +
        cable(mas(j.manoC, 8, 0), [264, 126]),
      medio: linea(mas(j.manoC, 2, -9), mas(j.manoC, 2, 9), 5) + trazo([mas(j.manoC, 2, -9), mas(j.manoC, 14, 0), mas(j.manoC, 2, 9)], 2.5),
    }),
    recorrido: (a, b) => paralela(a.manoC, b.manoC, [12, -52]),
  },
  'remo-mancuerna': {
    k: 1.15,
    musculos: ['espalda'],
    poses: [
      { cadera: [134, 110], torso: 14, cabeza: 10, manoC: [190, 156], codoC: -1, manoL: [204, 140], codoL: -1, pieC: [116, 194], pieL: [92, 144], puntaL: 190, rodillaL: 1, escPiernaL: [0.8, 1] },
      { cadera: [134, 110], torso: 14, cabeza: 10, manoC: [158, 121], codoC: -1, manoL: [204, 140], codoL: -1, pieC: [116, 194], pieL: [92, 144], puntaL: 190, rodillaL: 1, escPiernaL: [0.8, 1] },
    ],
    equipo: (j) => ({ detras: banco(84, 148, 142), delante: mancuerna(mas(j.manoC, 0, 2), 'h', 1) }),
    recorrido: () => flechaRecta([252, 156], [252, 112]),
  },
  'remo-banda': {
    k: 1.25,
    musculos: ['espalda'],
    poses: [
      { cadera: [96, 186], torso: 86, manoC: [156, 158], manoL: [160, 157], pieC: [182, 186], pieL: [186, 185], puntaC: 80 },
      { cadera: [96, 186], torso: 93, manoC: [118, 164], manoL: [122, 163], pieC: [182, 186], pieL: [186, 185], puntaC: 80 },
    ],
    equipo: (j) => ({
      detras: bandaElastica(j.manoL, [192, 172]),
      delante: bandaElastica(mas(j.manoC, 2, 1), [189, 176]) + linea([191, 166], [189, 184], 5, '#B8860B'),
    }),
    recorrido: (a, b) => paralela(a.manoC, b.manoC, [10, -48]),
  },
  'retraccion-prona': {
    k: 1.3,
    musculos: ['espalda'],
    poses: [
      { cadera: [152, 187], torso: 2, cabeza: -6, mira: -96, manoC: [238, 194], manoL: [246, 193], codoC: -1, pieC: [55.3, 189.5], pieL: [59, 188], puntaC: 188, escBrazoC: [0.32, 0.8], escBrazoL: [0.32, 0.9] },
      { cadera: [152, 187], torso: 7, cabeza: 2, mira: -88, manoC: [236, 163], manoL: [243, 163], codoC: 1, pieC: [55.3, 189.5], pieL: [59, 188], puntaC: 188, escBrazoC: [0.75, 1], escBrazoL: [0.75, 1] },
    ],
    equipo: () => ({ detras: caja(28, 198, 264, 4, T, 2) }),
    recorrido: () => flechaRecta([200, 150], [200, 118]),
  },

  // ───────────── Tracción vertical ─────────────
  'jalon-pecho': {
    k: 1.1,
    musculos: ['espalda'],
    poses: [
      { cadera: [122, 150], torso: 88, manoC: [142, 46], manoL: [148, 46], codoC: -1, pieC: [160, 194], pieL: [168, 194] },
      { cadera: [122, 150], torso: 100, cabeza: 96, manoC: [136, 94], manoL: [146, 90], codoC: -1, pieC: [160, 194], pieL: [168, 194], escBrazoC: [0.95, 0.9] },
    ],
    equipo: (j) => {
      const m = j.manoC
      const centro: P = [m[0] + 5, m[1] - 2]
      return {
        detras:
          torreCable(232, 40, 14) +
          linea([148, 17], [232, 17], 7) +
          polea([148, 20]) +
          cable(centro, [148, 22]) +
          linea([84, 198], [240, 198], 6) +
          caja(92, 162, 52, 10, T, 4) +
          linea([118, 172], [118, 198], 6) +
          linea([176, 198], [176, 134], 5, TC),
        medio: linea(mas(m, -13, 6), mas(m, 25, -11), 5),
        delante: linea([176, 134], [158, 134], 5) + disco([156, 136], 8),
      }
    },
    recorrido: () => flechaRecta([196, 52], [196, 98]),
  },
  'jalon-banda': {
    k: 1.1,
    musculos: ['espalda'],
    poses: [
      { cadera: [130, 152], torso: 82, manoC: [184, 74], manoL: [190, 72], codoC: -1, pieC: [92, 190], pieL: [98, 190], puntaC: 188 },
      { cadera: [130, 152], torso: 88, manoC: [154, 112], manoL: [160, 110], codoC: -1, pieC: [92, 190], pieL: [98, 190], puntaC: 188 },
    ],
    equipo: (j) => ({
      detras:
        caja(252, 14, 14, 186, TC, 2) + linea([252, 16], [252, 199], 3) + linea([266, 16], [266, 199], 3) +
        bandaElastica(j.manoL, [252, 32]) + disco([252, 32], 6),
      delante: bandaElastica(j.manoC, [252, 32]),
    }),
    recorrido: () => flechaRecta([214, 92], [186, 128]),
  },

  // ───────────── Tronco ─────────────
  'plancha-rodillas': {
    k: 1.3,
    musculos: ['abdomen'],
    poses: [
      { cadera: [148, 184], torso: 20, cabeza: 24, manoC: [238, 195], manoL: [244, 194], codoC: -1, pieC: [52, 189], pieL: [56, 188], puntaC: 188 },
      { cadera: [149, 174.5], torso: 18, cabeza: 12, manoC: [239, 194], manoL: [245, 193], codoC: -1, pieC: [60, 167], pieL: [64, 166], puntaC: 150, rodillaC: 1 },
    ],
    equipo: () => ({ detras: caja(34, 198, 240, 4, T, 2) }),
    recorrido: () => flechaRecta([150, 152], [150, 122]),
  },
  'plancha-frontal': {
    k: 1.25,
    musculos: ['abdomen'],
    poses: [
      { cadera: [150, 163], torso: 2, cabeza: 4, manoC: [238, 195], manoL: [244, 194], codoC: -1, pieC: [67, 184], pieL: [73, 184], puntaC: -84, rodillaC: 1 },
      { cadera: [150, 170], torso: 9, cabeza: 6, manoC: [238, 195], manoL: [244, 194], codoC: -1, pieC: [58, 187], pieL: [64, 187], puntaC: -70 },
    ],
    equipo: () => ({ detras: caja(30, 198, 240, 4, T, 2) }),
    recorrido: () => flecha([98, 166], [84, 150], [62, 158]),
  },
  'dead-bug': {
    k: 1.25,
    musculos: ['abdomen'],
    poses: [
      { cadera: [160, 187], torso: 180, manoC: [104, 122], manoL: [110, 122], codoC: 1, pieC: [212, 138], pieL: [206, 136], puntaC: 70 },
      { cadera: [160, 187], torso: 180, manoC: [44, 156], manoL: [110, 122], codoC: 1, codoL: 1, pieC: [212, 138], pieL: [252, 172], puntaC: 70, puntaL: 66 },
    ],
    equipo: () => ({ detras: caja(30, 198, 250, 4, T, 2) }),
    recorrido: () => flecha([92, 106], [58, 106], [40, 134]) + flecha([224, 120], [252, 126], [264, 150]),
  },
  'bird-dog': {
    k: 1.2,
    musculos: ['gluteo', 'lumbar'],
    poses: [
      { cadera: [134, 150], torso: 9, cabeza: 4, manoC: [190, 194], manoL: [196, 194], escBrazoC: [0.85, 0.85], codoC: -1, pieC: [90, 192], pieL: [96, 192], puntaC: 180, puntaL: 180 },
      { cadera: [134, 150], torso: 9, cabeza: 4, manoC: [190, 194], manoL: [251, 128], escBrazoC: [0.85, 0.85], escBrazoL: [1, 1], codoC: -1, pieC: [46, 138], pieL: [96, 192], puntaC: -100, puntaL: 180 },
    ],
    equipo: () => ({ detras: caja(34, 198, 220, 4, T, 2) }),
    recorrido: () => flecha([224, 178], [252, 172], [258, 146]) + flecha([62, 182], [40, 180], [34, 160]),
  },
  'press-pallof': {
    k: 1.05,
    musculos: ['abdomen'],
    poses: [
      { cadera: [112, 117], torso: 89, manoC: [134, 80], manoL: [137, 79], pieC: [110, 194.5], pieL: [118, 194.5] },
      { cadera: [112, 117], torso: 89, manoC: [166, 78], manoL: [168, 77], pieC: [110, 194.5], pieL: [118, 194.5] },
    ],
    equipo: (j, i) => {
      // Recuadro: la misma postura vista desde arriba, con la polea a un lado.
      const x = 250
      const yc = 128
      const manos: P = [x, i === 0 ? yc - 20 : yc - 50]
      const inset =
        `<rect x="196" y="44" width="112" height="126" rx="8" fill="${COLOR.fondo}" stroke="${TC}" stroke-width="2"/>` +
        caja(290, yc - 53, 12, 36, T, 2) + polea([290, yc - 35]) +
        cable(manos, [284, yc - 35]) +
        `<text x="252" y="162" text-anchor="middle" font-family="sans-serif" font-size="11" fill="${COLOR.cuerpo}">Desde arriba</text>` +
        `<ellipse cx="${x}" cy="${yc}" rx="24" ry="10" fill="${COLOR.cuerpo}"/>` +
        trazo(i === 0 ? [[x - 21, yc], [x - 25, yc - 16], [x - 3, yc - 20]] : [[x - 21, yc], [x - 3, yc - 50]], 8, COLOR.cuerpo) +
        trazo(i === 0 ? [[x + 21, yc], [x + 25, yc - 16], [x + 3, yc - 20]] : [[x + 21, yc], [x + 3, yc - 50]], 8, COLOR.cuerpo) +
        `<circle cx="${x}" cy="${yc - 2}" r="11" fill="${COLOR.cuerpo}" stroke="${COLOR.fondo}" stroke-width="1.6"/>` +
        disco([x, yc - 13], 2.6, COLOR.cuerpo) +
        disco(manos, 4.5, T)
      return {
        detras: torreCable(150, 70, 24, 0),
        medio: cable([150, 70], j.manoC),
        delante: linea(mas(j.manoC, 2, -7), mas(j.manoC, 2, 7), 4) + inset,
      }
    },
    recorrido: () => flechaRecta([126, 108], [160, 108]) + flechaRecta([216, 104], [216, 72]),
  },
  'plancha-lateral-rodillas': {
    k: 1.3,
    musculos: ['abdomen'],
    poses: [
      { cadera: [148, 186], torso: 25, cabeza: 34, deFrente: true, manoL: [212, 195], codoL: -1, manoC: [203, 94], codoC: -1, pieC: [64, 189], pieL: [68, 187], puntaC: 186, escBrazoL: [1, 0.3], escPiernaC: [1, 0.75] },
      { cadera: [149, 173], torso: 19, cabeza: 22, deFrente: true, manoL: [213, 195], codoL: -1, manoC: [209, 86], codoC: -1, pieC: [68, 190], pieL: [72, 188], puntaC: 186, escBrazoL: [1.08, 0.3], escPiernaC: [1, 0.75] },
    ],
    equipo: () => ({ detras: caja(34, 198, 220, 4, T, 2) }),
    recorrido: () => flechaRecta([112, 152], [112, 118]),
  },

  // ───────────── Accesorio ─────────────
  'elevacion-gemelos': {
    k: 1.1,
    musculos: ['gemelo'],
    poses: [
      { cadera: [134, 113], torso: 90, manoC: [184, 92], manoL: [184, 86], pieC: [134, 194], pieL: [141, 194], codoC: -1 },
      { cadera: [139, 103], torso: 90, manoC: [184, 90], manoL: [184, 84], pieC: [139, 184], pieL: [146, 184], puntaC: -42, codoC: -1 },
    ],
    equipo: (_, i) => {
      const c: P = [258, 124]
      const t: P = i === 0 ? [246, 140] : [248, 124]
      const pie = i === 0
        ? trazo([mas(t, -7, 7), mas(t, 30, 7)], 10, COLOR.cuerpo)
        : trazo([mas(t, -5, 8), mas(t, 20, 23), mas(t, 30, 23)], 10, COLOR.cuerpo)
      return {
        detras: caja(188, 20, 12, 180, TC, 2) + linea([188, 22], [188, 199], 3),
        delante:
          `<circle cx="${c[0]}" cy="${c[1]}" r="46" fill="${COLOR.fondo}" stroke="${TC}" stroke-width="3"/>` +
          trazo([[224, 153], [292, 153]], 3, TC) +
          trazo([mas(t, 0, 2), [t[0], 90]], 13, COLOR.cuerpo) +
          trazo([[t[0] - 5, 88], [t[0] - 5, 104]], 6, COLOR.resalte) +
          pie,
      }
    },
    recorrido: () => flechaRecta([106, 186], [106, 150]) + flechaRecta([230, 142], [230, 118]),
  },
  'paseo-granjero': {
    k: 1.1,
    musculos: ['antebrazo', 'hombro', 'abdomen'],
    poses: [
      { cadera: [130, 115], torso: 89, manoC: [131, 122], manoL: [139, 121], codoC: -1, pieC: [154, 193], pieL: [104, 190], puntaC: 12, puntaL: -34 },
      { cadera: [176, 115], torso: 89, manoC: [177, 122], manoL: [185, 121], codoC: -1, pieC: [150, 190], pieL: [202, 193], puntaC: -34, puntaL: 12 },
    ],
    equipo: (j) => ({ detras: mancuerna(mas(j.manoL, 3, 0), 'h', 1), delante: mancuerna(j.manoC, 'h', 1.1) }),
    recorrido: () => flechaRecta([222, 92], [276, 92]),
  },

  // ───────────── Cardio ─────────────
  'caminar-cinta': {
    k: 1.0,
    musculos: ['cuadriceps', 'gemelo'],
    poses: [
      { cadera: [146, 105], torso: 86, manoC: [128, 94], manoL: [170, 84], codoC: -1, pieC: [168, 176], pieL: [124, 174], puntaC: 14, puntaL: -30 },
      { cadera: [146, 105], torso: 86, manoC: [168, 84], manoL: [134, 94], codoC: -1, pieC: [124, 174], pieL: [172, 176], puntaC: -30, puntaL: 14 },
    ],
    equipo: () => ({
      detras:
        caja(66, 182, 176, 12, T, 6) + caja(72, 181, 164, 4, TC, 2) + disco([76, 196], 4) + disco([232, 196], 4) +
        linea([230, 184], [214, 78], 6) + linea([216, 92], [188, 94], 4) + caja(200, 66, 26, 15, T, 3),
    }),
    recorrido: () => flechaRecta([176, 208], [116, 208]),
  },
  'bici-estatica': {
    k: 1.05,
    musculos: ['cuadriceps', 'gluteo'],
    poses: [
      { cadera: [122, 98], torso: 62, cabeza: 68, manoC: [182, 84], manoL: [187, 82], pieC: [166, 136], pieL: [146, 168], puntaC: -4, puntaL: -10 },
      { cadera: [122, 98], torso: 62, cabeza: 68, manoC: [182, 84], manoL: [187, 82], pieC: [146, 168], pieL: [166, 136], puntaC: -10, puntaL: -4 },
    ],
    equipo: (j) => {
      const eje: P = [160, 157]
      const pC = mas(j.pieC, 5, 7)
      const pL = mas(j.pieL, 5, 7)
      const cuadro =
        linea([96, 198], [226, 198], 6) + linea([160, 157], [160, 197], 6) + linea([160, 157], [116, 112], 6) +
        linea([160, 157], [198, 152], 6) + linea([198, 197], [192, 92], 6) + linea([192, 92], [180, 88], 5) +
        caja(98, 107, 38, 8, T, 4) + disco([208, 160], 23, TC) + aro([208, 160], 23, 4) + disco([208, 160], 4) +
        caja(184, 66, 20, 14, T, 3) + linea([194, 80], [192, 92], 4)
      return {
        detras: cuadro + linea(eje, pL, 4) + linea(mas(pL, -7, 0), mas(pL, 7, 0), 4) + aro(eje, 10, 4),
        delante: linea(eje, pC, 4) + linea(mas(pC, -7, 0), mas(pC, 7, 0), 4) + disco(eje, 4),
      }
    },
    recorrido: () => flecha([120, 144], [108, 170], [134, 188]),
  },
  'marcha-sitio': {
    k: 1.1,
    musculos: ['cuadriceps', 'flexor'],
    poses: [
      { cadera: [156, 113], torso: 89, manoC: [142, 100], manoL: [186, 84], codoC: -1, pieC: [196, 152], pieL: [160, 194.5], puntaC: -12 },
      { cadera: [156, 113], torso: 89, manoC: [182, 84], manoL: [150, 102], codoC: -1, pieC: [158, 194.5], pieL: [200, 152], puntaL: -12 },
    ],
    recorrido: () => flecha([228, 168], [240, 138], [222, 112]),
  },

  // ───────────── Movilidad ─────────────
  'circulos-brazos': {
    k: 1.0,
    musculos: ['hombro'],
    poses: [
      { cadera: [156, 121.5], torso: 90, manoC: [162, 126], manoL: [168, 125], codoC: -1, pieC: [154, 195], pieL: [160, 195] },
      { cadera: [156, 121.5], torso: 90, manoC: [164, 25], manoL: [173, 27], codoC: -1, pieC: [154, 195], pieL: [160, 195] },
    ],
    recorrido: () => flecha([176, 128], [246, 74], [186, 30]) + flecha([146, 24], [78, 72], [136, 122]),
  },
  'gato-camello': {
    k: 1.25,
    musculos: ['lumbar'],
    poses: [
      { cadera: [122, 147], torso: 9, curva: -9, cabeza: 34, mira: -40, manoC: [180, 194], manoL: [186, 194], escBrazoC: [0.86, 0.86], codoC: -1, pieC: [78, 191], pieL: [84, 191], puntaC: 180 },
      { cadera: [122, 147], torso: 9, curva: 15, cabeza: -42, mira: -128, manoC: [180, 194], manoL: [186, 194], escBrazoC: [0.86, 0.86], codoC: -1, pieC: [78, 191], pieL: [84, 191], puntaC: 180 },
    ],
    equipo: () => ({ detras: caja(34, 198, 220, 4, T, 2) }),
    recorrido: () => flechaRecta([151, 112], [151, 82]),
  },
  'bisagra-sin-peso': {
    k: 1.1,
    musculos: ['isquios', 'gluteo'],
    poses: [
      { cadera: [150, 113], torso: 88, manoC: [155, 110], manoL: [160, 108], codoC: -1, pieC: [154, 194.5], pieL: [159, 194.5] },
      { cadera: [122, 121], torso: 24, cabeza: 24, manoC: [128, 120], manoL: [134, 118], codoC: 1, pieC: [154, 194.5], pieL: [159, 194.5] },
    ],
    recorrido: () => flechaRecta([104, 140], [66, 140]) + flecha([190, 48], [214, 58], [214, 84]),
  },
  'estiramiento-flexor-cadera': {
    k: 1.15,
    musculos: ['flexor'],
    poses: [
      { cadera: [138, 151], torso: 90, manoC: [142, 144], manoL: [150, 144], codoC: -1, pieC: [92, 190], puntaC: 186, pieL: [188, 194], puntaL: 0 },
      { cadera: [158, 156], torso: 91, manoC: [162, 149], manoL: [170, 149], codoC: -1, pieC: [92, 190], puntaC: 186, pieL: [188, 194], puntaL: 0 },
    ],
    equipo: () => ({ detras: caja(60, 198, 96, 4, T, 2) }),
    recorrido: () => flechaRecta([214, 128], [248, 128]),
  },
  'rotacion-toracica': {
    k: 1.25,
    musculos: ['espalda'],
    poses: [
      { cadera: [122, 147], torso: 9, cabeza: -8, manoC: [196, 138], codoC: -1, manoL: [182, 194], codoL: -1, escBrazoL: [0.87, 0.87], pieC: [78, 191], pieL: [84, 191], puntaC: 180, escBrazoC: [0.95, 0.95] },
      { cadera: [122, 147], torso: 9, cabeza: 12, mira: -20, manoC: [194, 126], codoC: 1, manoL: [182, 194], codoL: -1, escBrazoL: [0.87, 0.87], pieC: [78, 191], pieL: [84, 191], puntaC: 180, escBrazoC: [1, 1] },
    ],
    equipo: () => ({ detras: caja(34, 198, 220, 4, T, 2) }),
    recorrido: () => flecha([226, 168], [250, 124], [214, 88]),
  },
  'estiramiento-pecho-pared': {
    k: 1.1,
    musculos: ['pecho'],
    poses: [
      { cadera: [130, 113], torso: 90, manoC: [100, 34], codoC: 1, manoL: [142, 118], codoL: -1, pieC: [126, 194], pieL: [140, 194] },
      { cadera: [150, 115], torso: 84, manoC: [104, 38], codoC: 1, manoL: [166, 118], codoL: -1, pieC: [126, 193], pieL: [174, 194] },
    ],
    equipo: () => ({ detras: caja(84, 14, 13, 186, TC, 2) + linea([97, 15], [97, 199], 4) }),
    recorrido: () => flechaRecta([204, 92], [244, 92]),
  },
  'estiramiento-gemelo-pared': {
    k: 1.1,
    musculos: ['gemelo'],
    poses: [
      { cadera: [150, 115], torso: 82, manoC: [206, 82], manoL: [206, 76], codoC: -1, pieC: [118, 190], pieL: [172, 194], puntaC: -14 },
      { cadera: [163, 126], torso: 70, cabeza: 74, manoC: [206, 88], manoL: [206, 82], codoC: -1, pieC: [118, 194], pieL: [176, 194] },
    ],
    equipo: () => ({ detras: caja(210, 20, 14, 180, TC, 2) + linea([210, 22], [210, 199], 4) }),
    recorrido: () => flechaRecta([104, 112], [140, 120]) + flechaRecta([100, 164], [100, 184]),
  },
}

