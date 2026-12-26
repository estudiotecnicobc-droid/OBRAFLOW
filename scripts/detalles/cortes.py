"""Cortes 2D: zapata, tejas, columna, encadenado, muros de ladrillo y capa aisladora."""
import math
import corte_base
from corte_base import V
BR="#d98a66";BS="#8f4f35";MO="#e9ddd2";HI="#5b6470"
NAT='<pattern id="{k}-nat" width="18" height="18" patternUnits="userSpaceOnUse"><rect width="18" height="18" fill="#d9c8a9"/><path d="M2 6l5 5M10 2l4 4M9 13l5 3" stroke="#a8926b" stroke-width="1"/></pattern><pattern id="{k}-mad" width="40" height="9" patternUnits="userSpaceOnUse"><rect width="40" height="9" fill="#e6c994"/><path d="M0 5Q10 1 20 5T40 5" fill="none" stroke="#c19a55" stroke-width=".8"/></pattern>'
corte_base.PAT+=NAT
def comun(v,x,w,y0,y1,S):           # corte: un ladrillo por hilada
  v.R(x,y0,w,y1-y0,MO,BS,.8); y=y1
  while y-5*S>=y0-.1: v.R(x,y-5*S,w,5*S,BR,BS,.7); y-=6.5*S
def hueco(v,x,w,y,h):               # corte de una hilada, 9 tubos horizontales
  v.R(x,y,w,h,BR,BS,.9)
  for i in range(3):
    for j in range(3): v.R(x+w*(.08+.3*i),y+h*(.08+.3*j),w*.24,h*.24,"#f7dfd2","#b46f50",.6)
def corte(v,x0,x1,y): 
  m=(x0+x1)/2; v.P(f"M{x0-12} {y}H{m-7}l5 -7 6 14 5 -7H{x1+12}",st="#555")
def vert(v,x,y0,y1,t,lx=None,a="start"):
  v.P(f"M{x} {y0}V{y1}M{x-5} {y0}H{x+5}M{x-5} {y1}H{x+5}",st="#555"); v.T(lx or x+9,(y0+y1)/2+4,t,a,"dim")
# ZAPATA
v=V("zp",590,450,"Corte de zapata corrida de hormigón armado bajo muro");X=271;W=48
v.R(110,135,370,285,"@nat","none",0)
v.R(319,120,161,28,"@con","#888",.6);v.R(325,112,155,8,"#cfcabd","#8d887c",.5);v.P("M325 149H480",st="#1d4ed8",sw=2)
comun(v,X,W,48,96,4);comun(v,X,W,102,164,4);comun(v,X,W,170,280,4)
v.R(X-6,96,60,6,HI,"none",0);v.R(X-6,164,60,6,HI,"none",0);v.R(X-6,96,6,74,HI,"none",0);v.R(X+W,96,6,74,HI,"none",0)
v.R(185,370,220,20,"#dfe0de","#8a8f94",.8);v.R(195,280,200,90,"@ha","#70757b",1)
v.P("M213 338V350H377V338",st="#111",sw=2.6)
for x in(222,258,295,332,368): v.C(x,345.5,2.6)
v.P(f"M110 135H{X-6}",st="#6b5a3c",sw=2);corte(v,X,X+W,48)
v.L(100,95,X-3,130,"Cajón hidrófugo:","corta la humedad","que sube",a="end");v.L(100,230,X+10,225,"Mampostería","de cimiento",a="end");v.L(100,330,222,345.5,"Armadura de","repartición,","a lo largo",a="end");v.L(100,392,195,380,"Hormigón de","limpieza 5 cm",a="end")
v.L(490,100,440,116,"Piso interior",a="start");v.L(490,190,440,200,"Terreno / relleno","compactado",a="start");v.L(490,290,380,300,"Hormigón H-21",a="start");v.L(490,336,372,349,"Armadura principal","transversal al muro,","cara inferior",a="start")
v.P("M430 280V370M425 280H435M425 370H435",st="#555");v.T(490,316,"alto según cálculo","start","dim")
v.D(195,395,404,"ancho según suelo y cálculo");v.save("HA-ZAP")
# TEJAS
v=V("tj",590,390,"Corte de cubierta de tejas cerámicas sobre estructura de madera");a=math.atan(.32);c,s=math.cos(a),math.sin(a);O=(95,300)
g=lambda u,n:(O[0]+u*c-n*s,O[1]-u*s-n*c)
def q(u0,u1,n0,n1,f,st="#8a6a35",sw=.8): v.P([g(u0,n0),g(u1,n0),g(u1,n1),g(u0,n1)],f,st,sw)
q(0,420,-42,0,"@mad");q(0,420,0,6,"#f0dcb0");v.P([g(0,7),g(420,7)],st="#1d4ed8",sw=1.8);q(10,420,8,24,"@eps","#9cc3da");q(0,10,8,24,"#d6b070")
v.P([g(-16,20),g(0,25),g(420,25)],st="#111",sw=2);q(0,420,26.5,34,"#e2bd7a")
q(-2,10,34,50,"#c79a50")
for k in range(1,9): q(k*50-6,k*50+6,34,44,"#c79a50")
for k in range(1,9):
  u=k*50; e=8 if k==1 else 0; v.P([g(u-59-e,52),g(u+8,44),g(u+8,50.5),g(u-59-e,59),g(u-62-e,55)],"#c2603a","#7d3518",.9)
x,y=g(-10,40);x+=11;v.P(f"M{x-4:.1f} {y+4:.1f}V{y+34:.1f}H{x-34:.1f}V{y+4:.1f}h-4",st="#475569",sw=2.4)
def l(x,y,u,n,*t,**k): v.L(x,y,*g(u,n),*t,**k)
l(110,120,95,56,"Cada teja monta","sobre la de abajo");l(230,75,200,39,"Clavadera: traba","la teja");l(365,40,275,30,"Alfajía en el sentido de","la pendiente: deja correr el agua")
l(300,345,130,25,"Barrera de agua y viento");l(390,300,235,16,"Aislación térmica","rígida");l(470,262,320,7,"Barrera de vapor");l(505,225,385,3,"Machimbre");l(180,368,75,-20,"Cabio, sección","según cálculo");v.L(48,372,x-20,y+34,"Canaleta")
v.P("M555 150L515 163m7 -6l-7 6 9 2",st="#2563eb",sw=1.4);v.T(540,180,"pendiente ≥ 30 %",c="dim");v.save("CUB-TEJ")
# COLUMNA
v=V("cl",590,350,"Sección y vista de columna de hormigón armado");v.R(125,95,170,170,"#e6c994","#8a6a35");v.R(140,110,140,140,"@ha","#70757b",1)
v.P("M164 124H262Q266 124 266 128V232Q266 236 262 236H158Q154 236 154 232V128Q154 124 158 124H164L176 136M154 134L166 146",st="#1f2937",sw=2.4)
for p in((162,132),(258,132),(162,228),(258,228)): v.C(*p,5.5)
v.T(210,40,"SECCIÓN",c="dim");v.T(430,40,"VISTA DE LA ARMADURA",c="dim")
v.L(60,75,170,130,"Gancho a 135°,","hacia adentro");v.L(65,190,132,190,"Encofrado",a="end");v.L(175,300,162,228,"Barras longitudinales","según cálculo, mínimo 4 Ø 12")
v.P("M140 90H154M140 86V94M154 86V94",st="#555");v.T(200,80,"recubrimiento ≥ 2 cm","start","dim")
v.R(390,60,80,250,"@ha","#70757b",1)
for x in(400,460): v.P(f"M{x} 48V322",st="#222",sw=3.4)
for y in range(76,310,28): v.P(f"M397 {y}H463",st="#1f2937",sw=2)
vert(v,485,160,188,"≤ 12 Ø de la barra");v.T(494,190,"(Ø 12: ≤ 14 cm)","start","dim");v.L(520,110,463,104,"Estribos Ø 6")
v.save("HA-COL")
# ENCADENADO
v=V("en",590,370,"Corte de encadenado de hormigón armado sobre muro cerámico hueco");S=5.4;w=18*S;x=246
hueco(v,x,w,196,18*S)
v.R(x,293.2,w,5,MO,"#a39d90",.5);v.R(x,298,w,36,BR,BS,.9)
for i in range(3): v.R(x+w*(.08+.3*i),304,w*.24,23,"#f7dfd2","#b46f50",.6)
v.R(x,188,w,8,MO,"#a39d90",.6)
v.R(x-14,90,14,118,"#e6c994","#8a6a35");v.R(x+w,90,14,118,"#e6c994","#8a6a35");v.R(x,90,w,98,"@ha","#70757b",1)
v.P(f"M{x+22} 101H{x+w-14}Q{x+w-11} 101 {x+w-11} 104V174Q{x+w-11} 177 {x+w-14} 177H{x+14}Q{x+11} 177 {x+11} 174V104Q{x+11} 101 {x+14} 101H{x+22}L{x+32} 111M{x+11} 109L{x+21} 119",st="#1f2937",sw=2.2)
for p in((x+18,108),(x+w-18,108),(x+18,170),(x+w-18,170)): v.C(*p,4.6)
corte(v,x,x+w,335)
v.L(150,75,x+24,103,"Estribos con gancho a 135°");v.L(180,140,x-7,140,"Encofrado lateral",a="end");v.L(180,178,x+18,170,"4 barras mínimo,","según cálculo",a="end");v.L(180,250,x+16,240,"Ladrillo hueco,","tubos horizontales",a="end")
v.L(450,75,x+w-40,95,"Hormigón H-21");v.L(420,232,x+w-6,192,"Mortero de asiento: tapar los","tubos y mojar antes de colar",a="start")
vert(v,x+w+34,90,188,"alto según cálculo,");v.T(x+w+43,157,"habitual 0,20 m o más","start","dim");v.D(x,x+w,350,"")
v.T(x+w/2,364,"ancho del muro",c="dim");v.save("HA-ENC")
# LADRILLO COMUN
v=V("lc",590,350,"Muro de ladrillo común de 0,15 m: vista y corte");S=3.6;y1=284;x0=50;x1=330
v.R(x0,284-9*6.5*S,x1-x0,9*6.5*S,MO,BS,1)
for k in range(9):
  y=y1-(k+1)*6.5*S+1.5*S;x=x0-(0 if k%2==0 else 13.25*S)
  while x<x1:
    a_,b_=max(x,x0),min(x+25*S,x1)
    if b_-a_>2: v.R(a_,y,b_-a_,5*S,BR,BS,.7)
    x+=26.5*S
S2=3.6;xc=440;ww=12*S2;top=284-9*6.5*S
v.R(xc,top,ww,284-top,MO,BS,.8)
for k in range(9): v.R(xc,y1-(k+1)*6.5*S+1.5*S,ww,5*S,BR,BS,.7)
v.P([(xc-6,top),(xc-6,284),(xc+ww+6,284),(xc+ww+6,top)],st="#777",sw=1,e='stroke-dasharray="4 3"')
v.T(190,40,"VISTA",c="dim");v.T(xc+ww/2,40,"CORTE",c="dim")
v.L(120,316,110,263,"Junta 1,5 cm, trabada");v.L(265,316,250,250,"Ladrillo 5×12×25, de soga")
v.D(xc,xc+ww,300,"0,12 m sin revoque");v.T(xc+ww/2,334,"0,15 m con revoques",c="dim")
v.L(530,120,xc+ww+6,150,"Revoque","(otra tarea)");v.save("MAM-COM15")
# HUECO 12
v=V("h12",590,350,"Muro de ladrillo cerámico hueco de 12: vista y corte");S=3.2;h=18*S;j=1.2*S;x0=45;x1=345;n=4;y1=290;top=y1-n*(h+j)
v.R(x0,top,x1-x0,y1-top,MO,BS,1)
for k in range(n):
  y=y1-(k+1)*(h+j)+j;x=x0-(0 if k%2==0 else 17.1*S)
  while x<x1:
    a_,b_=max(x,x0),min(x+33*S,x1)
    if b_-a_>2:
      v.R(a_,y,b_-a_,h,BR,BS,.8)
      for r in range(1,6): v.P(f"M{a_:.1f} {y+r*h/6:.1f}H{b_:.1f}",st="#b8674a",sw=.6)
    x+=34.2*S
  hueco(v,440,12*S,y,h);v.R(440,y-j if k<n-1 else y,12*S,j if k<n-1 else .1,MO,"#a39d90",.4)
v.R(440,y1,12*S,3,MO,"none",0)
v.T(195,30,"VISTA",c="dim");v.T(440+6*S,30,"CORTE",c="dim")
v.L(195,322,200,y1-40,"Ladrillo hueco 12×18×33, tubos horizontales");v.L(530,110,440+9*S,top+25,"Tubos: se ven","en el corte");v.L(530,215,440+11.5*S,y1-2*(h+j)-j/2+h+j,"Junta de","asiento");v.D(440,440+12*S,308,"0,12 m sin revoque")
v.save("MAM-HUE12")
# CAPA AISLADORA
v=V("cp",590,410,"Corte de capa aisladora horizontal doble con cajón, unida al azotado exterior y al piso");S=5;W=60;X=265
v.R(100,212,165,170,"@nat","none",0);v.R(325,262,155,120,"@nat","none",0)
v.R(X-40,310,140,72,"@ha","#70757b",1)
comun(v,X,W,45,150,S);comun(v,X,W,158,262,S);comun(v,X,W,270,310,S)
v.P([(100,206),(257,196),(257,216),(100,216)],"@con","#888",.8);v.P("M255 197V216",st="#222",sw=3)
v.R(X-8,45,8,225,HI,"none",0);v.R(X-15,45,7,146,"#bdb7aa","#8d887c",.5);v.R(X-8,150,W+16,8,HI,"none",0);v.R(X-8,262,W+16,8,HI,"none",0);v.R(X+W,150,8,120,HI,"none",0)
v.P(f"M{X} 159.2H{X+W}",st="#000",sw=1.8)
v.R(X+W+8,205,147,54,"@con","#888",.6);v.R(X+W+8,197,147,8,HI,"none",0);v.R(X+W+8,186,147,11,"#cfcabd","#8d887c",.5);v.R(X+W+8,180,147,6,"#c4704f","#7d3f28",.6);v.P(f"M{X+W+4} 260.5H480",st="#1d4ed8",sw=2)
v.R(X+W,45,8,105,"#ddd7ca","#a39d90",.5)
corte(v,X,X+W,45)
v.L(92,90,X-4,100,"Azotado hidrófugo,","unido al cajón",a="end");v.L(92,150,X+14,154,"Capa superior,","sobre el piso",a="end");v.L(92,200,130,209,"Vereda con","junta sellada",a="end");v.L(92,270,X+10,266,"Capa inferior,","bajo el contrapiso",a="end");v.L(92,345,240,345,"Viga o cimiento",a="end")
v.L(490,100,X+W+4,175,"Cajón: cara interior",a="start");v.L(490,160,440,183,"Piso y carpeta",a="start");v.L(490,192,440,201,"Mortero hidrófugo,","unido al cajón",a="start");v.L(490,232,440,232,"Contrapiso",a="start");v.L(490,266,440,260.5,"Film 200 µm",a="start")
vert(v,398,150,180,"≥ 5 cm");v.P(f"M{X+W+10} 150H403",st="#888",sw=.7,e='stroke-dasharray="3 3"')
v.T(170,35,"EXTERIOR",c="dim");v.T(410,35,"INTERIOR",c="dim");v.save("MAM-CAP")
