"""Vistas 3D: losa con bloque de telgopor, base aislada con chanfles, muro portante de 18 y muro común de 30."""
from motor3d import *

# LOSA CON TELGOPOR
m=M("q3",3,"Vista 3D por capas de losa de viguetas con ladrillo sapo de telgopor");D=110;X=(0,50,100);EP="#5b93b3"
for x in X:
  dec=(lambda x=x:[m.mul([[(x+q-.5,-10,1.2),(x+q+.5,-10,1.2),(x+q+.5,-10,2.2),(x+q-.5,-10,2.2)] for q in(-3.4,0,3.4)]+[[(x-.5,-10,8),(x+.5,-10,8),(x+.5,-10,9),(x-.5,-10,9)]],"#222")])
  m.ext([(x-6,0),(x+6,0),(x+6,3),(x+2,4.4),(x-2,4.4),(x-6,3)],-10,D,"#a7afb7","#4b5563",.6,dec);m.box(x-2,x+2,-10,D,4.4,9.5,"#a7afb7","#4b5563",.6)
for i,x in enumerate(X[:-1]):
  for a,b in(((0,39.7),(40,D)) if i else ((0,D),)):
    m.box(x+6.2,x+43.8,a,b,0,4.4,"@eps",EP,.7)
    m.ext([(x+3.6,4.4),(x+46.4,4.4),(x+46.4,9),(x+43,12),(x+7,12),(x+3.6,9)],a,b,"@eps",EP,.7)
for x in X:
  for q0,q1 in((-3.6,-2),(2,3.6)):
    if (x==0 and q0<0) or(x==100 and q0>0): continue
    m.box(x+q0,x+q1,44,D,4.4,9.5,"@ha","#888",.3)
  m.box(-2 if x==0 else x-3.6,102 if x==100 else x+3.6,44,D,9.5,12,"@ha","#888",.3)
m.comp(-2,102,38,70,13.2,13.9,lambda:[m.lin([[(x,40,13.6),(x,70,13.6)] for x in range(2,101,15)]+[[(-2,y,13.6),(102,y,13.6)] for y in(43,58)],"#1f2937",1.7)])
m.box(-2,102,70,D,12,17,"@ha")
m.lab("l",(0,-10,5),"Vigueta pretensada");m.lab("l",(1,52,12),"Nervio lleno de","hormigón");m.lab("l",(17,58,13.6),"Malla electrosoldada");m.lab("l",(24,0,.6),"Apoya en las alas","de la vigueta")
m.lab("r",(80,92,17),"Capa de compresión","5 cm");m.lab("r",(77,18,12),"Ladrillo sapo","de telgopor (EPS)");m.lab("r",(100,-10,2),"Tipo y separación","según el fabricante");m.save("HA-EPS")

# BASE AISLADA CON CHANFLES
m=M("b3",2.7,"Vista 3D de base aislada con cara superior en pendiente y un cuarto cortado para ver la armadura");H="@ha";E="#5b5148"
m.box(-72,72,-16,126,-20,-5,"@nat","#bda87c");m.box(-61,61,-6,116,-5,0,"#dfe0de")
f=lambda P,sh:m.face(P,f"url(#{m.k}-ha)",E,.7,sh)
R="#8a3b12"
def atras():
  o=[f([(-55,55,25),(-55,110,25),(-16,71,45),(-16,55,45)],.02),f([(-16,55,45),(16,55,45),(16,71,45),(-16,71,45)],0),
     f([(55,55,25),(55,110,25),(16,71,45),(16,55,45)],.1),f([(55,55,0),(55,110,0),(55,110,25),(55,55,25)],.2),
     f([(-55,55,0),(55,55,0),(55,55,25),(16,55,45),(-16,55,45),(-55,55,25)],.05)]
  return o
def frente():
  return [f([(-55,0,25),(-55,55,25),(-16,55,45),(-16,39,45)],.02),f([(-16,39,45),(0,39,45),(0,55,45),(-16,55,45)],0),
          f([(-55,0,25),(0,0,25),(0,39,45),(-16,39,45)],.06),f([(0,0,0),(0,55,0),(0,55,45),(0,39,45),(0,0,25)],.18),
          f([(-55,0,0),(0,0,0),(0,0,25),(-55,0,25)],.05)]
m.comp(-55,55,55,110,0,45,atras);m.comp(-55,0,0,55,0,45,frente)
for y in(5,17,29,41,51): m.box(0,52,y,y+1.1,5,6.1,R,"#111",.3);m.box(52,53.1,y,y+1.1,5,15,R,"#111",.3)
for x in(3,15,27,39,48): m.box(x,x+1.1,3,55,6.1,7.2,"#333","#111",.3);m.box(x,x+1.1,1.9,3,6.1,16,"#333","#111",.3)
for x,y,z in((-9,46,45),(7.8,46,8.4),(-9,63,45),(7.8,63,45)): m.box(x,x+1.3,y,y+1.3,z,112,"#444","#111",.3)
m.box(7.8,27,46,47.3,7.2,8.4,"#444","#111",.3)
for z in(52,64,76,88,100):
  a,b,c,d=-9.7,9.8,45.3,65
  m.box(a,b,c,c+.7,z,z+.7,R,"#5a230a",.3);m.box(a,b,d-.7,d,z,z+.7,R,"#5a230a",.3);m.box(a,a+.7,c+.7,d-.7,z,z+.7,R,"#5a230a",.3);m.box(b-.7,b,c+.7,d-.7,z,z+.7,R,"#5a230a",.3)
m.lab("l",(-8.4,46,96),"Barras de espera","de la columna");m.lab("l",(-4,45.3,64.3),"Estribos");m.lab("l",(-38,30,33.7),"Chanfle: cara superior","en pendiente, en los","cuatro lados");m.lab("l",(-40,0,12),"Borde vertical,","alto según cálculo");m.lab("l",(-52,-6,-2.5),"Hormigón de limpieza","5 cm")
m.lab("r",(13,68,45),"Descanso para el","encofrado de la columna");m.lab("r",(40,76,32.7),"Hormigón H-21");m.lab("r",(24,46,8),"Pata apoyada en","la parrilla");m.lab("r",(45,5,6),"Parrilla en las","dos direcciones");m.lab("r",(72,20,-12),"Terreno firme");m.save("HA-BAS")

# MURO PORTANTE 18, HUECOS HACIA ARRIBA
m=M("r3",3.1,"Vista 3D de muro de ladrillo cerámico portante de 18 con los huecos hacia arriba",kx=.55,ky=.5);D=120
def pieza(a,b,z):
  def dec():
    n=max(1,round((b-a)/5.5));c=(b-a)/n
    o=[m.mul([[(.9+j*5.6,a+i*c+.7,z+19),(5.8+j*5.6,a+i*c+.7,z+19),(5.8+j*5.6,a+(i+1)*c-.7,z+19),(.9+j*5.6,a+(i+1)*c-.7,z+19)] for i in range(n) for j in range(3)],"#5a2a18")]
    o.append(m.mul([[(.9+j*5.6,a+(i+1)*c-.7,z+19),(5.8+j*5.6,a+(i+1)*c-.7,z+19),(5.8+j*5.6,a+i*c+(c-.7)*.55+.4,z+19),(.9+j*5.6,a+i*c+(c-.7)*.55+.4,z+19)] for i in range(n) for j in range(3)],"#a85c3f"))
    o.append(m.lin([[(18,y,z),(18,y,z+19)] for y in [a+q*3 for q in range(1,int((b-a)/3)+1) if q*3<b-a-.5]]+[[(x,a,z),(x,a,z+19)] for x in range(3,18,3)],"#a8583a",.4));return o
  m.box(0,18,a,b,z,z+19,BR,BS,.7,dec)
z=0
for k in range(4):
  ini=[0,17,34,51][k];y=ini
  while y<D-1:
    b=min(y+33,D);pieza(y,b,z)
    if b<D: m.box(0,18,b,min(b+1,D),z,z+19,MO,"#a39d90",.4)
    y+=34
  z+=19
  if k<3: m.box(0,18,ini+17,D,z,z+1,MO,"#a39d90",.4);z+=1
m.lab("l",(3.4,9,19),"Huecos verticales,","hacia arriba");m.lab("l",(9,0,8),"Ladrillo portante","18×19×33");m.lab("l",(9,17,19.6),"Junta de asiento 1 cm")
m.lab("r",(9,95,z),"Última hilada: recibe","el encadenado");m.lab("r",(18,67.5,50),"Junta vertical 1 cm");m.lab("r",(18,70,30),"Hiladas trabadas","a media pieza");m.save("MAM-POR")

# MURO COMUN 30
m=M("t3",3.1,"Vista 3D de muro de ladrillo común de 30 con hiladas de sogas y tizones alternadas",ky=.42);D=98
def sogas():
  y=0;o=[]
  while y<D-.5: o.append((y,min(y+25,D)));y+=26.5
  return o
def tizones():
  y=19.9;o=[(0,12),(13.25,18.65)]
  while y<D-.5: o.append((y,min(y+12,D)));y+=13.25
  return o
z=0;ini=[0,0,0,13.25,26.5,33.15,53,59.65]
for k,st in enumerate(ini):
  P=[p for p in(tizones() if k%2 else sogas()) if p[0]>=st-.01]
  for i,(a,b) in enumerate(P):
    fin=P[i+1][0] if i+1<len(P) else D
    C=BR if k%2==0 else "#cf7a55"
    if k%2: m.box(0,25,a,b,z,z+5,C,BS,.6)
    else: m.box(0,12,a,b,z,z+5,C,BS,.6);m.box(12,13,a,b,z,z+5,MO,"#a39d90",.4);m.box(13,25,a,b,z,z+5,C,BS,.6)
    if fin>b+.01: m.box(0,25,b,fin,z,z+5,MO,"#a39d90",.4)
  z+=5
  if k<len(ini)-1: m.box(0,25,ini[k+1],D,z,z+1.5,MO,"#a39d90",.4);z+=1.5
m.lab("l",(12.5,0,1.5),"Hilada de sogas: dos","ladrillos en paralelo");m.lab("l",(8,0,9),"Hilada de tizones:","atraviesan el muro");m.lab("l",(12.5,22.5,24.5),"Tizón entero, 25 cm")
m.lab("r",(12.5,80,z),"0,25 m sin revoque,","0,30 m con revoques");m.lab("r",(25,16,9),"Cuarterón: corre","la traba");m.lab("r",(25,64,28.5),"Soga");m.lab("r",(25,78,22),"Tizón: pisa la","junta de abajo");m.save("MAM-COM30")
