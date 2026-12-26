"""Cortes 2D: losa con bloque de telgopor, base aislada con chanfles, muro portante de 18 y muro común de 30."""
import cortes  # noqa: F401  (registra las tramas de terreno y madera)
from corte_base import SVG, V
from cortes import BR, BS, MO, corte, vert

# LOSA DE VIGUETAS CON BLOQUE DE TELGOPOR
v=V("ep",590,350,"Corte de losa de viguetas pretensadas con ladrillo sapo de telgopor");z0=215;S=4.2;X=[85,295,505]
Z=lambda z:z0-S*z
v.R(60,Z(17),470,17*S,"@ha","none",0)
for a,b in zip(X,X[1:]):
  v.P([(a+6.3*S,Z(0)),(b-6.3*S,Z(0)),(b-6.3*S,Z(4.2)),(b-4*S,Z(4.2)),(b-4*S,Z(9)),(b-7.5*S,Z(12)),(a+7.5*S,Z(12)),(a+4*S,Z(9)),(a+4*S,Z(4.2)),(a+6.3*S,Z(4.2))],"@eps","#5b93b3",1.2)
for x in X:
  v.P([(x-6*S,Z(0)),(x+6*S,Z(0)),(x+6*S,Z(3)),(x+4.5*S,Z(4)),(x+2*S,Z(4.6)),(x+2*S,Z(9.5)),(x-2*S,Z(9.5)),(x-2*S,Z(4.6)),(x-4.5*S,Z(4)),(x-6*S,Z(3))],"#9aa3ac","#4b5563",1)
  for q in(-3.4,0,3.4): v.C(round(x+q*S,1),round(Z(1.6),1),1.8)
  v.C(x,round(Z(8.3),1),1.8)
v.R(20,Z(17)-2,40,17*S+4,"#fff","none",0);v.R(530,Z(17)-2,40,17*S+4,"#fff","none",0)
v.P(f"M60 {Z(17):.1f}H530",st="#555",sw=1.2);v.P(f"M65 {Z(14.5):.1f}H525",st="#1f2937",sw=1.6)
for x in range(80,525,63): v.C(x,round(Z(14.5)-2,1),1.7)
for x in(60,530): v.P(f"M{x} {Z(17)-8:.1f}V{Z(8)-6:.1f}l-5 4 10 6-5 4V{Z(0)+8:.1f}",st="#555")
v.L(120,60,150,Z(14.5),"Malla electrosoldada","con recubrimiento");v.L(290,60,250,Z(15.8),"Capa de compresión 5 cm");v.L(460,60,295+3.6*S,Z(10.6),"Nervio lleno de hormigón","junto con la capa")
v.L(190,268,190,Z(3),"Ladrillo sapo de telgopor (EPS),","apoyado en las alas");v.L(400,268,302,Z(2.4),"Vigueta pretensada","según tabla del fabricante")
v.D(85,295,312,"entre ejes ≈ 0,50 m")
v.P(f"M548 {Z(17):.1f}V{Z(0):.1f}M543 {Z(17):.1f}H553M543 {Z(0):.1f}H553",st="#555");v.T(570,Z(8),"17 cm",c="dim");v.save("HA-EPS")

# BASE AISLADA CON CHANFLES
v=V("bs",590,440,"Corte de base aislada de hormigón armado con cara superior en pendiente");X=295;g=lambda x,z:(X+x*2,370-z*2)
v.R(95,120,400,295,"@nat","none",0)
v.P([(95,120),(495,120)],st="#6b5a3c",sw=2)
v.P([g(-65,-5),g(65,-5),g(65,0),g(-65,0)],"#dfe0de","#8a8f94",.8)
v.P([g(-55,0),g(55,0),g(55,25),g(16,45),(g(11,45)),g(11,150),g(-11,150),g(-11,45),g(-16,45),g(-55,25)],"@ha","#70757b",1)
v.P([g(-51,15),g(-51,5),g(51,5),g(51,15)],st="#111",sw=2.6)
for x in range(-48,49,12): v.C(*g(x,6.8),2.6)
for s in(-1,1): v.P([g(s*8,155),g(s*8,8.6),g(s*26,8.6)],st="#222",sw=3)
for z in(16,32,*range(48,150,12)): v.P([g(-8.8,z),g(8.8,z)],st="#1f2937",sw=1.8)
corte(v,X-22,X+22,70)
v.L(85,150,X-20,150,"Columna o tronco",a="end");v.L(85,218,X-12,306,"Estribos también","dentro de la base",a="end");v.L(85,270,g(-34,35.8)[0],g(-34,35.8)[1],"Chanfle: cara superior","en pendiente",a="end");v.L(85,330,g(-48,12)[0],g(-51,12)[1],"Parrilla en las","dos direcciones,","con ganchos",a="end");v.L(85,392,g(-62,-2.5)[0],g(0,-2.5)[1],"Hormigón de","limpieza 5 cm",a="end")
v.L(505,150,450,170,"Relleno compactado",a="start");v.L(505,215,g(8,60)[0],g(8,60)[1],"Barras de espera","de la columna",a="start");v.L(505,268,g(14,45)[0],g(14,45)[1],"Descanso para","el encofrado",a="start");v.L(505,372,g(22,8.6)[0],g(22,8.6)[1],"Pata apoyada","en la parrilla",a="start")
vert(v,g(61,0)[0],g(0,25)[1],g(0,0)[1],"borde según cálculo",g(61,0)[0]+9)
v.D(g(-55,0)[0],g(55,0)[0],396,"lado según suelo y cálculo");v.save("HA-BAS")
SVG["HA-BAS"]=SVG["HA-BAS"].replace('viewBox="0 0 590','viewBox="-36 0 650')

# MURO PORTANTE 18
v=V("mp18",590,430,"Planta, vista y corte de muro de ladrillo cerámico portante de 18 con huecos verticales");S=3
def planta(x,y,l):
  v.R(x,y,l*S,18*S,BR,BS,.9)
  n=round(l/5.5);c=l/n
  for i in range(n):
    for j in range(3): v.R(x+(i*c+.9)*S,y+(.9+j*5.6)*S,(c-1.3)*S,4.9*S,"#7d3f28","#5a2a18",.4)
v.T(45,34,"PLANTA: los huecos quedan hacia arriba","start","dim")
v.R(45,46,101*S,18*S,MO,BS,.8)
for k in range(3): planta(45+k*34*S,46,33)
v.T(45,140,"VISTA","start","dim");v.T(440,140,"CORTE","start","dim");top=152
v.R(45,top,101*S,4*20*S,MO,BS,.8)
for k in range(4):
  y=top+k*20*S+S;x=45-(0 if k%2 else 17*S)
  while x<45+101*S-1:
    a_,b_=max(x,45),min(x+33*S,45+101*S)
    if b_-a_>2:
      v.R(a_,y,b_-a_,19*S,BR,BS,.8)
      for q in range(1,int((b_-a_)/9)+1):
        if q*9<b_-a_-1: v.P(f"M{a_+q*9:.1f} {y}V{y+19*S:.1f}",st="#b8674a",sw=.5)
    x+=34*S
  v.R(440,y-S,18*S,S,MO,"#a39d90",.4);v.R(440,y,18*S,19*S,BR,BS,.8)
  for j in range(3): v.R(440+(.9+j*5.6)*S,y,4.9*S,19*S,"#f3d3c2","#b46f50",.6)
yb=top+80*S
v.L(445,60,45+75*S,62,"Ladrillo portante","18×19×33",a="start");v.L(445,100,45+33.5*S,90,"Junta vertical 1 cm",a="start")
v.L(110,415,45+20*S,yb-19*S,"Junta de asiento 1 cm");v.L(260,415,250,yb-30,"Hiladas trabadas a media pieza")
v.L(545,215,440+15*S,235,"Huecos","verticales");v.D(440,440+18*S,yb+14,"0,18 m sin revoque")
v.save("MAM-POR")

# MURO COMUN 30
v=V("lc30",590,470,"Plantas, vista y corte de muro de ladrillo común de 30 con hiladas alternadas");S=2.9;L=105.0
def ladr(x,y,a,b): v.R(x,y,a,b,BR,BS,.7)
def sogas(L=L):
  o=[];y=0
  while y<L-.5: o.append((y,min(25,L-y)));y+=26.5
  return o
def tizones(L=L):
  o=[(0,12),(13.25,5.4)];y=19.9
  while y<L-.5: o.append((y,min(12,L-y)));y+=13.25
  return o
for t,y0,f in(("HILADA A: dos sogas en paralelo",40,0),("HILADA B: tizones, atraviesan el muro",146,1)):
  v.T(45,y0-8,t,"start","dim");v.R(45,y0,L*S,25*S,MO,BS,.8)
  for y,l in(tizones() if f else sogas()):
    if f: ladr(45+y*S,y0,l*S,25*S)
    else: ladr(45+y*S,y0,l*S,12*S);ladr(45+y*S,y0+13*S,l*S,12*S)
v.T(45,250,"VISTA","start","dim");v.T(430,250,"CORTE","start","dim");top=260
v.R(45,top,L*S,8*6.5*S,MO,BS,.8);v.R(430,top,25*S,8*6.5*S,MO,BS,.8)
for k in range(8):
  y=top+(7-k)*6.5*S+1.5*S
  for p,l in(tizones() if k%2 else sogas()): ladr(45+p*S,y,l*S,5*S)
  if k%2: ladr(430,y,25*S,5*S)
  else: ladr(430,y,12*S,5*S);ladr(430+13*S,y,12*S,5*S)
b=top+52*S
v.P([(430-7,top),(430-7,b),(430+25*S+7,b),(430+25*S+7,top)],st="#777",e='stroke-dasharray="4 3"')
v.L(395,70,45+88*S,40+12.5*S,"Junta interior","llena de mezcla",a="start")
v.L(150,236,45+15.5*S,146+68,"Cuarterón: corre la traba");v.L(395,190,45+85*S,146+13*S,"Tizón: ata las","dos caras",a="start")
v.L(150,440,45+30*S,b-4,"Cada tizón pisa la junta de abajo");v.L(550,300,430+25*S+7,320,"Revoque","(otra tarea)")
v.D(430,430+25*S,b+12,"0,25 m sin revoque");v.T(430+12.5*S,b+42,"0,30 m con revoques",c="dim");v.save("MAM-COM30")
