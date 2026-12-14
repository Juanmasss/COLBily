/**
 * Las 21 paletas de COLBily: las mismas de Ajustes en la web (PALETAS en index.html).
 * c = [fondo, tarjeta, borde, texto, acento 1, acento 2]; up/down = colores de subir/bajar (opcionales).
 * tests/tema.test.ts revisa que sean idénticas a las de la web.
 */
export type Paleta = { id: string; n: string; d: string; c: [string, string, string, string, string, string]; up?: string; down?: string };

export const PALETAS: Paleta[] = [
  {id: "principal",n: "COLBily",d: "Verde COLBily y turquesa: la de la marca",c: ["#0A211D","#102E29","#1F4A42","#F5F8F6","#29C795","#55DDE0"],up: "#3BE0A8",down: "#FF6B7A"},
  {id: "blanco-negro",n: "Blanco y negro",d: "Minimalista y elegante",c: ["#FFFFFF","#F4F4F5","#D4D4D8","#18181B","#111111","#52525B"]},
  {id: "bosque-cafe",n: "Verde bosque y café",d: "Natural, sobrio y cálido",c: ["#101713","#19251C","#344B39","#F1E9D8","#7DBB88","#B98A61"]},
  {id: "blanco-apple",n: "Blanco Apple",d: "Limpio y premium",c: ["#F5F5F7","#FFFFFF","#D2D2D7","#1D1D1F","#007AFF","#34C759"]},
  {id: "negro-oled",n: "Negro OLED",d: "Oscuro puro y contrastado",c: ["#000000","#0A0A0A","#292929","#F5F5F5","#FFFFFF","#A3A3A3"]},
  {id: "esmeralda",n: "Esmeralda financiera",d: "Finanzas y patrimonio",c: ["#071A16","#0D2921","#205445","#E4FFF5","#34D399","#7DE0BD"]},
  {id: "cafe-crema",n: "Café y crema",d: "Cálido, clásico y tranquilo",c: ["#211A17","#30251F","#5B4437","#F6EBDD","#D4A373","#E8C9A6"]},
  {id: "azul-ejecutivo",n: "Azul ejecutivo",d: "Banca profesional",c: ["#071426","#0D2038","#243D5D","#EAF2FF","#4C9AFF","#55D6D0"]},
  {id: "blanco-azul",n: "Blanco y azul",d: "Dashboard claro",c: ["#F3F6FB","#FFFFFF","#DCE4EF","#172033","#3468F5","#16A6C9"]},
  {id: "grafito-naranja",n: "Grafito y naranja",d: "Industrial y moderno",c: ["#141414","#202020","#393939","#F5F5F5","#FF922B","#FFC078"]},
  {id: "vino-rosa",n: "Vino y rosa",d: "Elegante y distintivo",c: ["#1D1019","#2B1825","#543046","#FFF0F6","#F06595","#D8A7C7"]},
  {id: "morado-lavanda",n: "Morado y lavanda",d: "Creativo, cercano al actual",c: ["#100D1D","#1B1530","#403260","#F3EDFF","#A78BFA","#E0B7FF"]},
  {id: "cian",n: "Cian tecnológico",d: "Futurista y nítido",c: ["#061317","#0B2026","#1A414B","#E6FCFF","#22D3EE","#4ADEDE"]},
  {id: "oliva-arena",n: "Verde oliva y arena",d: "Orgánico y discreto",c: ["#191B12","#25291B","#484C32","#F2F0DE","#A3B86C","#D6C79A"]},
  {id: "petroleo-oro",n: "Azul petróleo y oro",d: "Premium sin exceso de brillo",c: ["#0D1D22","#142A30","#2D4850","#F2F1E8","#D9AE58","#6CC6C0"]},
  {id: "rojo-oscuro",n: "Rojo oscuro",d: "Fuerte y sobrio",c: ["#180C10","#271319","#4A252D","#FFECEF","#FF647C","#E5A0AA"]},
  {id: "menta-blanco",n: "Menta y blanco",d: "Ligero y fresco",c: ["#F0FAF6","#FFFFFF","#D0E7DC","#17362C","#249B76","#91D9B7"]},
  {id: "arena-terracota",n: "Arena y terracota",d: "Editorial y cálido",c: ["#F6F0E6","#FFF9F0","#E5D6C3","#34271F","#C66B45","#D7A17B"]},
  {id: "noche-plata",n: "Azul noche y plata",d: "Discreto y corporativo",c: ["#0C111B","#151D2A","#303C4D","#EDF2F8","#8BB4E8","#B6C2D2"]},
  {id: "amarillo-carbon",n: "Amarillo y carbón",d: "Energético y visible",c: ["#141414","#202020","#404040","#FAFAF5","#FACC15","#F59E0B"]},
  {id: "cyberpunk",n: "Cyberpunk",d: "Neón y alto contraste",c: ["#090714","#151126","#3A2859","#F8F4FF","#F472F5","#22D3EE"]},
];
