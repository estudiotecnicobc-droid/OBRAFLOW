"""Corte 2D del muro portante cerámico de 18 y datos de su ficha."""
from corte_base import SVG
o=[]
def R(x,y,w,h,f,s="none",sw=.8,x_=""): o.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{f}" stroke="{s}" stroke-width="{sw}" {x_}/>')
def P(d,f="none",s="#666",sw=1,x_=""): o.append(f'<path d="{d}" fill="{f}" stroke="{s}" stroke-width="{sw}" {x_}/>')
o.append('''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 590 430" role="img" aria-label="Corte de muro portante cerámico de 18 cm con viga, aislación hidrófuga y piso sobre terreno"><defs>
<pattern id="mp-nat" width="18" height="18" patternUnits="userSpaceOnUse"><rect width="18" height="18" fill="#d9c8a9"/><path d="M2 6l5 5M10 2l4 4M9 13l5 3" stroke="#a8926b" stroke-width="1"/></pattern>
<pattern id="mp-tos" width="12" height="10" patternUnits="userSpaceOnUse"><rect width="12" height="10" fill="#ecdfc6"/><path d="M1 3h4M7 8h4" stroke="#bfa97f" stroke-width="1"/></pattern>
<pattern id="mp-con" width="18" height="16" patternUnits="userSpaceOnUse"><rect width="18" height="16" fill="#dcdcd8"/><path d="M3 4l4-2 2 3-4 2zM11 10l4-1 1 4-4 0z" fill="#c08f78"/><circle cx="4" cy="12" r="1" fill="#888"/><circle cx="14" cy="4" r="1" fill="#888"/></pattern>
<pattern id="mp-ha" width="14" height="14" patternUnits="userSpaceOnUse"><rect width="14" height="14" fill="#c9ccd0"/><circle cx="3" cy="4" r="1.2" fill="#969ba1"/><circle cx="10" cy="10" r="1.6" fill="#a5aab0"/></pattern>
<pattern id="mp-lana" width="14" height="10" patternUnits="userSpaceOnUse"><rect width="14" height="10" fill="#fbe9a6"/><path d="M0 5Q3.5 -2 7 5T14 5" fill="none" stroke="#cfa93a" stroke-width="1"/></pattern></defs>
<style>.lbl{font:10.5px Arial,Helvetica,sans-serif;fill:#333}.dim{font:bold 10.5px Arial,Helvetica,sans-serif;fill:#555}</style>''')
# suelos
R(60,262,155,118,"url(#mp-nat)"); R(60,350,360,58,"url(#mp-nat)")
R(287,303,133,47,"url(#mp-tos)"); P("M287 350H420",s="#8a7a5c")
R(287,296,6,8,"url(#mp-tos)")
# vereda
P("M60 252L206 244V268H60Z","url(#mp-con)","#888",.8); P("M207 244V268",s="#333",sw=2.4)
# viga
R(215,296,72,80,"url(#mp-ha)","#70757b",1)
o.append('<rect x="223" y="304" width="56" height="64" rx="4" fill="none" stroke="#333" stroke-width="1.6"/>')
for x,y,r in[(228,309,2.4),(274,309,2.4),(228,363,3),(243,363,3),(259,363,3),(274,363,3)]:o.append(f'<circle cx="{x}" cy="{y}" r="{r}" fill="#222"/>')
# ladrillos: tubos verticales
def B(y0,y1):
  R(215,y0,72,y1-y0,"#d98a66","#8f4f35",1)
  for x in(221,238,255,272): R(x,y0+.5,9,y1-y0-1,"#f3d3c2","#b46f50",.6)
R(215,40,72,250,"#c9c4b8")
B(44,126);B(130,204);B(216,290)
# interior del muro
R(292,200,14,35,"url(#mp-lana)"); R(288,44,18,159,"url(#mp-lana)","#b9962f",.6)
P("M292 239V234M292 239H306V234",s="#444",sw=1.8)
P("M307.5 44V236",s="#1d4ed8",sw=1.6,x_='stroke-dasharray="5 2"')
R(309,44,6,190,"#f7f7f4","#888")
# revoques ext
R(209,40,6,250,"#5b6470"); R(202,44,7,192,"#bdb7aa","#8d887c",.5); R(198,44,4,190,"#eee9de","#a39d90",.5)
# cajon
for y in(204,290): R(209,y,82,6,"#5b6470")
P("M215 210.8H287",s="#000",sw=2)
R(287,204,4,92,"#5b6470")
# piso
R(292,253,128,49,"url(#mp-con)","#888",.6)
R(291,247,129,6,"#5b6470"); R(292,239,128,8,"#cfcabd","#8d887c",.5)
R(309,236,111,3,"#7f9b8a"); R(315,230,105,6,"#c4704f","#7d3f28",.7); P("M365 230V236",s="#fff",sw=1.5)
R(315,203,4,27,"#c4704f","#7d3f28",.7)
P("M291 303H420",s="#1d4ed8",sw=2)
# cortes
P("M188 46L240 38L250 50L262 32L272 44L325 38V20H188Z","#fff","none"); P("M188 46L240 38L250 50L262 32L272 44L325 38",s="#555")
R(420,195,12,215,"#fff"); P("M420 222V262L415 267L425 275L420 280V410",s="#555")
P("M60 246V318L55 323L65 331L60 336V410",s="#555")
P("M60 408H420",s="#a8926b",sw=.8)
def L(side,ty,tx,px,py,*t):
  x=182 if side=="l" else 436
  a="end" if side=="l" else "start"
  # codo
  if side=="l": P(f"M{x+2} {ty-3.5}H{x+8}L{px} {py}",s="#777",sw=.8)
  else: P(f"M{x-2} {ty-3.5}H{x-8}L{px} {py}",s="#777",sw=.8)
  o.append(f'<circle cx="{px}" cy="{py}" r="1.9" fill="#ea580c"/>')
  for i,s in enumerate(t): o.append(f'<text class="lbl" x="{x}" y="{ty+i*12}" text-anchor="{a}">{s}</text>')
L("l",70,0,200,80,"Revoque fino 0,5 cm")
L("l",96,0,205.5,102,"Revoque grueso 1,5 cm")
L("l",122,0,212,126,"Azotado hidrófugo")
L("l",148,0,246,160,"Ladrillo portante 18×19×33","(tubos verticales)")
L("l",186,0,230,207,"Capa aisladora superior","+ fieltro asfáltico")
L("l",222,0,207,246,"Vereda con pendiente","y junta sellada")
L("r",62,0,299,72,"Lana de vidrio 50 mm y","estructura de 35 separada")
L("r",94,0,307.5,104,"Barrera de vapor","(lado interior)")
L("r",126,0,312,134,"Placa de yeso 12,5 mm")
L("r",150,0,317,212,"Zócalo cerámico")
L("r",174,0,345,233,"Piso cerámico pegado")
L("r",198,0,385,243,"Carpeta 2 cm")
L("r",222,0,400,250,"Mortero hidrófugo 1,5 cm")
L("r",272,0,405,280,"Contrapiso 12 cm")
L("r",298,0,408,303,"Film polietileno 200 µm")
L("r",326,0,400,328,"Tosca compactada")
L("r",384,0,390,384,"Terreno natural")
# etiquetas inferiores
def D(x,px,py,t):
  P(f"M{x} 413V404L{px} {py}",s="#555",sw=.8); o.append(f'<circle cx="{px}" cy="{py}" r="1.9" fill="#ea580c"/><text class="lbl" x="{x}" y="424" text-anchor="middle">{t}</text>')
D(140,222,293,"Capa aisladora inferior")
D(300,268,340,"Viga portamuro H°A° según cálculo")
o.append('<text class="dim" x="120" y="30" text-anchor="middle">EXTERIOR</text><text class="dim" x="385" y="30" text-anchor="middle">INTERIOR</text></svg>')
svg="".join(o).replace("\n","")
SVG["MAM-POR18"]=svg
dt=[("Viga portamuro","H°A°, sección y armadura según cálculo"),("Capas aisladoras y cajón","mortero 1:3 + hidrófugo, 1,5 cm"),("Fieltro asfáltico","1 mm, en la capa superior"),("Ladrillo portante","18 × 19 × 33 cm, tubos verticales"),("Mortero de asiento","cemento de albañilería y arena, junta 1 cm"),("Azotado exterior","1 : 3 (cemento : arena) + hidrófugo, 5 a 7 mm"),("Revoque grueso","¼ : 1 : 3 (cemento : cal : arena), 1,5 cm"),("Revoque fino","⅛ : 1 : 3 (cemento : cal aérea : arena fina), 0,5 cm"),("Estructura interior","solera 35 y montante 34 mm cada 0,40 m, separada 2 cm del muro"),("Lana de vidrio","50 mm, en la cámara de 54 mm"),("Barrera de vapor","polietileno 200 µm, lado interior"),("Placa de yeso","12,5 mm"),("Film bajo contrapiso","polietileno 200 µm"),("Contrapiso","¼ : 1 : 4 : 8 (cemento : cal : arena : cascote), 12 cm"),("Mortero hidrófugo bajo carpeta","1:3 + hidrófugo, 1,5 cm"),("Carpeta","1 : ¼ : 3 (cemento : cal : arena), 2 cm")]
rel=[("OF-EXC-103","Relleno con suelo seleccionado y compactación"),("OF-FUN-004","Vigas de fundación de H°A°"),("OF-AIS-201","Cajón hidrófugo completo"),("OF-REV-202","Revoque completo exterior a la cal"),("OF-TAB-201","Revestimiento autoportante de placa de yeso con lana de vidrio"),("OF-AIS-207","Barrera de vapor en muros"),("OF-AIS-002","Aislación hidrófuga bajo contrapiso"),("OF-CON-003","Contrapiso de cascote sobre terreno"),("OF-CAR-204","Mortero hidrófugo bajo carpeta"),("OF-CAR-001","Carpeta de nivelación"),("OF-PIS-101","Piso cerámico (provisión y colocación)"),("OF-ZOC-101","Zócalo cerámico o porcelanato")]
FICHA=dict(version=1,ficha="MAM-POR18",gremio="Mampostería",titulo="Muro portante cerámico de 18 con fundación, aislaciones y piso",
descripcion="Encuentro de un muro exterior de ladrillo cerámico portante con la viga de fundación y el piso sobre terreno. Muestra cómo se unen las capas que frenan la humedad y dónde va la aislación térmica. La tarea incluye solo la pared con su mezcla: las demás capas se presupuestan aparte.",
pie="Corte. Esquema ilustrativo, sin escala.",datosTecnicos=[dict(label=a,value=b) for a,b in dt],
notas=["La aislación hidrófuga tiene que ser continua: capa inferior, cajón, capa superior y azotado exterior se unen sin cortes.","La barrera de vapor va del lado interior de la lana, con juntas encintadas.","Los tubos del ladrillo portante van verticales. No canaletear en horizontal sin verificar la estructura.","Verificar la transmitancia térmica (K) y la condensación para cada obra, con los montantes metálicos incluidos.","«Revoque completo exterior a la cal» ya reúne azotado, grueso y fino: no sumarlos además."],
fuente="Valores de referencia de práctica habitual en AMBA. Ajustar al proyecto, al proveedor y al estudio de suelos o cálculo cuando corresponda.",relacionadasTitulo='Tareas que completan el detalle',relacionadas=[dict(codigo=a,nombre=b) for a,b in rel])
