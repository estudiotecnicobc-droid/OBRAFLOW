"""Vistas 3D por capas de los detalles constructivos."""
from motor3d import *
# MURO COMUN
m=M("c3",3.6,"Vista 3D por capas de muro de ladrillo común de 15");D=84
z=m.muro(0,12,0,9,D,"comun",0,4)
m.box(-.7,0,0,D,0,50,HI);m.box(-2.2,-.7,0,D,0,40,"#bdb7aa");m.box(-2.7,-2.2,0,D,0,30,"#eee9de")
m.box(12,13.5,44,D,0,46,"#cfc8b8");m.box(13.5,14,60,D,0,38,"#f3efe6")
m.lab("l",(-.35,0,46),"Azotado hidrófugo");m.lab("l",(-1.5,0,36),"Revoque grueso exterior");m.lab("l",(-2.45,0,24),"Revoque fino exterior");m.lab("l",(6,0,2.5),"Ladrillo común","5×12×25, de soga");m.lab("l",(6,8,12.3),"Junta de asiento","1,5 cm")
m.lab("r",(12,34,28),"Hiladas trabadas");m.lab("r",(13.5,52,30),"Revoque grueso interior");m.lab("r",(14,74,20),"Revoque fino interior");m.save("MAM-COM15")
# HUECO 12
m=M("h3",3,"Vista 3D por capas de tabique de ladrillo hueco de 12");D=100
m.muro(0,12,0,4,D,"hueco",0,12)
m.box(-1.5,0,0,D,0,62,"#cfc8b8");m.box(-2,-1.5,0,D,0,46,"#f3efe6")
m.box(12,13.5,56,D,0,58,"#cfc8b8");m.box(13.5,14,74,D,0,48,"#f3efe6")
m.lab("l",(-.75,0,54),"Revoque grueso");m.lab("l",(-1.75,0,36),"Revoque fino");m.lab("l",(6,0,9),"Tubos horizontales,","a lo largo del muro");m.lab("l",(6,12,18.6),"Junta de asiento")
m.lab("r",(12,40,47),"Ladrillo hueco 12×18×33");m.lab("r",(12,34.4,28),"Hiladas trabadas");m.lab("r",(13.5,65,40),"Revoque grueso");m.lab("r",(14,88,20),"Revoque fino");m.save("MAM-HUE12")
# CAPA AISLADORA
m=M("p3",3.3,"Vista 3D por capas de capa aisladora doble con cajón");D=80
m.box(-32,-9,0,D,-44,-8,"@nat","#bda87c");m.box(22,62,0,D,-44,-16.6,"@nat","#bda87c");m.box(-9,22,0,D,-44,-26,"@ha")
m.box(-9,-1.6,0,D,-26,-8,"@nat","#bda87c");m.box(-1.6,0,0,D,-26,-18,"@nat","#bda87c");m.box(13.6,22,0,D,-26,-16.6,"@nat","#bda87c");m.box(12,13.6,0,D,-26,-18,"@nat","#bda87c")
m.muro(0,12,-25,1,D,"comun");m.box(0,12,0,D,-26,-25,MO,"#a39d90",.4);m.box(0,12,0,D,-20,-18,MO,"#a39d90",.4)
m.box(0,12,0,D,-18,-16.4,HI);z=m.muro(0,12,-16.4,3,D,"comun",0,0);m.box(0,12,0,D,z,z+1.6,HI);T=z+1.6;m.box(0,12,0,D,T,T+.6,"#111","#111")
m.box(12,13.6,0,D,-18,T+.6,HI);m.muro(0,12,T+.6,5,D,"comun",8,6)
m.box(-1.6,0,0,D,-18,T+30,HI);m.box(-3.1,-1.6,0,D,-3,T+22,"#bdb7aa");m.box(-2.2,-1.6,0,D,-8,-3,"#222","#222")
m.ext([(-32,-8),(-2.2,-8),(-2.2,-3),(-32,-4.6)],0,D,"@con","#777")
m.box(13.6,62,0,D,-16.6,-16,AZ,AZ);m.box(13.6,62,0,D,-16,-6,"@con","#777");m.box(13.6,62,14,D,-6,-4.4,HI);m.box(13.6,62,28,D,-4.4,-2.2,GR);m.box(15.1,62,44,D,-2.2,-1,"#c4704f","#7d3f28",.5,lambda:[m.lin([[(38,44,-1),(38,D,-1)],[(15,66,-1),(62,66,-1)]],"#f6e6dc",1)])
m.box(12,13.5,50,D,T+.6,T+26,"#cfc8b8")
m.lab("l",(-.8,0,T+26),"Azotado hidrófugo,","unido al cajón");m.lab("l",(-2.4,0,T+12),"Revoque exterior");m.lab("l",(5,0,T-.8),"Capa superior,","con imprimación asfáltica");m.lab("l",(-20,8,-4),"Vereda con pendiente","y junta sellada");m.lab("l",(4,0,-17.2),"Capa inferior");m.lab("l",(0,0,-36),"Viga o cimiento")
m.lab("r",(12,40,T+15),"Mampostería");m.lab("r",(13.5,66,T+16),"Revoque interior");m.lab("r",(13.6,20,2),"Cajón: cara interior");m.lab("r",(52,60,-1),"Piso");m.lab("r",(62,34,-3.3),"Carpeta");m.lab("r",(62,24,-5.2),"Mortero hidrófugo,","unido al cajón");m.lab("r",(62,24,-11),"Contrapiso");m.lab("r",(62,18,-16.3),"Film 200 µm");m.save("MAM-CAP")
# ZAPATA
m=M("z3",2.75,"Vista 3D de zapata corrida de hormigón armado bajo muro");D=100
m.box(-55,55,0,D,-22,-5,"@nat","#bda87c");m.box(-30,30,4,D,-5,0,"#dfe0de")
for x in(-20,-10,0,10,20): m.box(x-.6,x+.6,8,32,6.2,7.4,"#333","#111",.3)
for y in(12,24): m.box(-21.5,21.5,y,y+1.2,5,6.2,"#8a3b12","#111",.3);m.box(-22.7,-21.5,y,y+1.2,5,12,"#8a3b12","#111",.3);m.box(21.5,22.7,y,y+1.2,5,12,"#8a3b12","#111",.3)
m.box(-25,25,32,D,0,25,"@ha")
m.muro(-6,6,25,6,D,"comun",36,3)
z=25+6*6.5-1.5;m.box(-6,6,56,D,z,z+1.6,HI);m.muro(-6,6,z+1.6,2,D,"comun",56,0);zt=z+1.6+11.5;m.box(-6,6,56,D,zt,zt+1.6,HI);m.box(-7.6,-6,56,D,z,zt+1.6,HI);m.box(6,7.6,56,D,z,zt+1.6,HI);m.muro(-6,6,zt+1.6,3,D,"comun",62,5)
m.box(-55,-30,64,D,-5,z+4,"@nat","#bda87c");m.box(-30,-25,64,D,0,z+4,"@nat","#bda87c");m.box(-25,-7.6,64,D,25,z+4,"@nat","#bda87c");
m.box(30,55,64,D,-5,z-1,"@nat","#bda87c");m.box(25,30,64,D,0,z-1,"@nat","#bda87c");m.box(7.6,25,64,D,25,z-1,"@nat","#bda87c");m.box(7.6,55,64,D,z-1,z-.4,AZ,AZ);m.box(7.6,55,64,D,z-.4,z+9,"@con","#777");m.box(7.6,55,78,D,z+9,z+11,GR)
m.lab("l",(-7.6+.8,56,zt-4),"Cajón hidrófugo");m.lab("l",(-45,64,40),"Relleno compactado");m.lab("l",(-1,36,29),"Mampostería","de cimiento");m.lab("l",(-15,32,18),"Zapata de H°A°,","medidas según cálculo");m.lab("l",(-22,12,9),"Armadura principal,","transversal al muro");m.lab("l",(-28,4,-2.5),"Hormigón de","limpieza 5 cm")
m.lab("r",(50,90,z+11),"Carpeta y piso");m.lab("r",(55,72,z+4),"Contrapiso");m.lab("r",(55,72,z-.7),"Film 200 µm");m.lab("r",(20.6,9,7.4),"Armadura de","repartición");m.lab("r",(55,30,-14),"Terreno natural");m.save("HA-ZAP")
# COLUMNA
m=M("o3",3,"Vista 3D de columna de hormigón armado con armadura y encofrado");
m.box(-22,42,-16,40,-12,0,"@ha")
m.box(0,20,0,20,0,42,"@ha")
m.box(-2.5,0,-2.5,22.5,0,64,MAD);m.box(0,20,20,22.5,0,64,"#d6ad66");
for x in(3.1,15.7):
  for y in(3.1,15.7): m.box(x,x+1.2,y,y+1.2,42,132,"#333","#111",.3)
for k in range(7):
  z=46+12*k
  m.box(2.5,17.5,2.5,3.1,z,z+.6,"#8a3b12","#5a230a",.3);m.box(2.5,17.5,16.9,17.5,z,z+.6,"#8a3b12","#5a230a",.3);m.box(2.5,3.1,3.1,16.9,z,z+.6,"#8a3b12","#5a230a",.3);m.box(16.9,17.5,3.1,16.9,z,z+.6,"#8a3b12","#5a230a",.3)
m.lab("l",(3.7,3.1,112),"Barras longitudinales","según cálculo,","mínimo 4 Ø 12");m.lab("l",(8,2.5,82.3),"Estribos cerrados Ø 6");m.lab("l",(-1.2,-2.5,40),"Encofrado");m.lab("l",(-14,-16,-6),"Losa o fundación")
m.lab("r",(17.5,10,94.3),"Separación hasta 12 Ø","de la barra (Ø 12: 14 cm)");m.lab("r",(20,10,24),"Hormigón H-21");m.lab("r",(19.2,1.5,42),"Recubrimiento ≥ 2 cm","desde el estribo");m.save("HA-COL")
# ENCADENADO
m=M("n3",3.1,"Vista 3D de encadenado de hormigón armado sobre muro hueco");D=100
z=m.muro(0,18,0,2,D,"hueco",0,14);m.box(0,18,14,D,z,z+1.5,MO,"#a39d90",.4);b=z+1.5
for x in(3.1,13.9):
  for q in(3.1,15.7): m.box(x,x+1,18,56,b+q,b+q+1,"#333","#111",.3)
for k in range(3):
  y=22+12*k
  m.box(2.5,15.5,y,y+.6,b+2.5,b+3.1,"#8a3b12","#5a230a",.3);m.box(2.5,15.5,y,y+.6,b+16.7,b+17.3,"#8a3b12","#5a230a",.3);m.box(2.5,3.1,y,y+.6,b+3.1,b+16.7,"#8a3b12","#5a230a",.3);m.box(14.9,15.5,y,y+.6,b+3.1,b+16.7,"#8a3b12","#5a230a",.3)
m.box(0,18,56,D,b,b+20,"@ha");m.box(-2.5,0,46,D,b-8,b+20,MAD);m.box(18,20.5,74,D,b-8,b+20,MAD)
m.lab("l",(-1.2,46,b+15),"Encofrado lateral");m.lab("l",(3.6,18,b+16.2),"4 barras mínimo,","según cálculo");m.lab("l",(8,22,b+2.8),"Estribos cerrados");m.lab("l",(6,14,z+.7),"Mortero de asiento:","tapa los tubos");m.lab("l",(7,0,9),"Ladrillo hueco,","tubos horizontales")
m.lab("r",(12,70,b+20),"Hormigón H-21");m.lab("r",(20.5,88,b+8),"Encofrado lateral");m.lab("r",(18,50,28),"Hiladas trabadas");m.save("HA-ENC")
# LOSA
m=M("l3",3,"Vista 3D por capas de losa de viguetas y bloques cerámicos");D=100;X=(0,50,100)
for x in X:
  dec=(lambda x=x:[m.mul([[(x+q-.5,-10,1.2),(x+q+.5,-10,1.2),(x+q+.5,-10,2.2),(x+q-.5,-10,2.2)] for q in(-3.4,0,3.4)]+[[(x-.5,-10,8),(x+.5,-10,8),(x+.5,-10,9),(x-.5,-10,9)]],"#222")])
  V="#a7afb7"
  m.ext([(x-6,0),(x+6,0),(x+6,3),(x+2,4.4),(x-2,4.4),(x-6,3)],-10,D,V,"#4b5563",.6,dec);m.box(x-2,x+2,-10,D,4.4,9.5,V,"#4b5563",.6)
for i,x in enumerate(X[:-1]):
  for k in range(4):
    a=k*25;a0,b0=x+6.2,x+43.8
    def dec(a=a,a0=a0,b0=b0): 
      w=(b0-a0)/4;return [m.mul([[(a0+w*(p+.12),a,zz),(a0+w*(p+.88),a,zz),(a0+w*(p+.88),a,zz+4.3),(a0+w*(p+.12),a,zz+4.3)] for p in range(4) for zz in(4.9,)]+[[(a0+w*(p+.12),a,1),(a0+w*(p+.88),a,1),(a0+w*(p+.88),a,3.9),(a0+w*(p+.12),a,3.9)] for p in range(4)],"#7d3f28")] if a==0 else []
    m.box(a0,b0,a,a+24.6,0,4.4,BR,BS,.6)
    m.ext([(x+3.6,4.4),(x+46.4,4.4),(x+46.4,10),(x+44,12),(x+6,12),(x+3.6,10)],a,a+24.6,BR,BS,.6,dec)
for x in X:
  for q0,q1 in((-3.6,-2),(2,3.6)):
    if (x==0 and q0<0) or(x==100 and q0>0): continue
    m.box(x+q0,x+q1,34,D,4.4,9.5,"@ha","#888",.3)
  l=x-(0 if x==0 else 3.6);r=x+(0 if x==100 else 3.6)
  if x==0:l=-2
  if x==100:r=102
  m.box(l,r,34,D,9.5,12,"@ha","#888",.3)
def malla():
  return [m.lin([[(x,30,13.6),(x,60,13.6)] for x in range(2,101,15)]+[[(-2,y,13.6),(102,y,13.6)] for y in(33,48)],"#1f2937",1.7)]
m.comp(-2,102,30,60,13.2,13.9,malla)
m.box(-2,102,60,D,12,17,"@ha")
m.lab("l",(0,-10,5),"Vigueta pretensada");m.lab("l",(6,42,11.9),"Nervio lleno de","hormigón");m.lab("l",(17,48,13.6),"Malla electrosoldada")
m.lab("l",(24,0,.6),"Bloque apoyado en","las alas de la vigueta");m.lab("r",(80,82,17),"Capa de compresión","5 cm");m.lab("r",(77,12,12),"Bloque cerámico");m.lab("r",(100,-10,2),"Tipo y separación","según el fabricante");m.save("HA-LOS",700)
# AZOTEA
m=M("a3",2.9,"Vista 3D por capas de azotea con aislación térmica, membrana y embudo");D=104;E=100;F=128
cx=lambda x:9+.05*abs(x-E)
m.box(0,F,0,D,-12,0,"@ha");m.box(15,F,10,D,0,.7,AZ,AZ);m.box(15,F,20,D,.7,5.7,"@eps","#7fb0cc")
def capa(y0,a,b,f,st=ED,x0=15,x1=F,**k):
  L=[(x0,min(E,x1))]+([(E,x1)] if x1>E else [])
  for p,q in L: m.ext([(p,a(p)),(q,a(q)),(q,b(q)),(p,b(p))],y0,D,f,st,**k)
capa(32,lambda x:5.7,cx,"@con","#777");c1=lambda x:cx(x)+2.5;capa(46,cx,c1,GR)
m.muro(3,15,0,9,D,"comun",0,0);zt=9*6.5-1.5;m.box(1.5,3,0,D,0,zt,"#bdb7aa");m.box(0,16.8,26,D,zt,zt+4,"#c9ccd0")
m.ext([(15,c1(15)),(20,c1(20)),(15,c1(15)+5)],46,D,GR)
B="#3a3d42"
m.ext([(15,c1(15)+5),(20,c1(20)),(20.4,c1(20)+.5),(15.5,c1(15)+5.4)],60,D,B,"#111")
m.box(15,15.5,60,D,c1(15)+5.4,c1(15)+30,B,"#111")
s0=lambda x:c1(x)+.5;s1=lambda x:c1(x)+1
capa(60,c1,s0,B,"#111",x0=20.4);capa(60,s0,s1,"#4a4e54","#111",x0=20.4,x1=62)
def emb():
  import math
  y=82;z=s0(E);o=[];P=lambda r,z,n=20:[(E+r*math.cos(2*math.pi*i/n),y+r*math.sin(2*math.pi*i/n),z) for i in range(n)]
  o.append(m.pol(P(9,z),"#8b929a","#222",.8));o.append(m.pol(P(5.5,z),"#1b1d20","#222",.6))
  a,b=P(5.5,z,14),P(3,z+7,14);o.append(m.lin([[p,q] for p,q in zip(a,b)],"#d7dbe0",1.2));o.append(m.pol(P(3,z+7),"#d7dbe0","#444",.6));return o
m.comp(E-10,E+10,72,92,s0(E)+.7,s0(E)+9,emb)
m.lab("l",(6,26,zt+2),"Cubremuro con goterón");m.lab("l",(8,0,40),"Muro de carga");m.lab("l",(40,0,-6),"Losa")
m.lab("r",(15.5,84,c1(15)+20),"Babeta ≥ 20 cm","sobre media caña");m.lab("r",(62,90,s1(62)),"Solape ≥ 10 cm: el paño","de arriba monta sobre","el de abajo");m.lab("r",(E+2,82,s0(E)+7),"Embudo con rejilla,","en el punto más bajo");m.lab("r",(F,80,s0(F)-.2),"Membrana 4 mm","+ imprimación");m.lab("r",(F,54,cx(F)+1),"Carpeta con pendiente");m.lab("r",(F,40,8),"Contrapiso con","pendiente ≥ 2 %");m.lab("r",(F,26,3),"Aislación térmica");m.lab("r",(F,15,.4),"Barrera de vapor");m.save("CUB-MEM")
# CHAPA
m=M("w3",2.6,"Vista 3D por capas de cubierta de chapa con aislación sobre correas",slope=.15);D=122
G="#93a1b0"
for y in(8,60,110):
  m.box(-42,112,y,y+.6,-10,-.6,G,"#334155");m.box(-42,112,y,y+5,-.6,0,G,"#334155");m.box(-42,112,y+.6,y+5,-10,-9.4,G,"#334155")
m.box(-12,112,0,D,0,.6,AZ,AZ);m.box(-6,112,0,D,.6,5,"@lana","#b9962f")
Q="#b8c2cc"
x=22
while x<112:
  a=[(x,5),(x+9,5),(x+12,9),(x+15,9),(x+18,5)]
  for p,q in zip(a,a[1:]):
    n=(0,.6) if p[1]==q[1] else ((-.45,.35) if q[1]>p[1] else (.45,.35))
    m.ext([p,q,(q[0],q[1]+.6),(p[0],p[1]+.6)],-8,D,Q,"#4b5a69",.6)
  for y in(10.5,62.5): m.box(x+12.7,x+14.3,y-.8,y+.8,9.6,10.8,"#222","#000",.3)
  x+=18
W0=x
m.box(20,W0+2,104,D+4,9.8,10.6,"#8a3f2a","#4a1d10")
m.box(20,W0+2,-18,-4,-9,-8.4,"#7c8a99","#334155");m.box(20,W0+2,-18,-17.4,-8.4,2,"#7c8a99","#334155");m.box(20,W0+2,-4.6,-4,-8.4,1,"#7c8a99","#334155")
m.lab("l",(-30,60,-5),"Correa C, separación","según cálculo");m.lab("l",(-9,20,.6),"Barrera de vapor","(cara interior)");m.lab("l",(8,30,5),"Aislación térmica");m.lab("l",(30,-18,-4),"Canaleta")
m.lab("r",(100,112,10.6),"Cumbrera");m.lab("r",(x-18+13.5,62.5,10.8),"Tornillo en la cresta,","fijado a la correa");m.lab("r",(x-18+4,34,5.6),"Chapa: los canales bajan","con la pendiente ≥ 10 %");m.save("CUB-CHA")
# TEJAS
m=M("j3",2.35,"Vista 3D por capas de cubierta de tejas sobre estructura de madera",slope=.35);D=124
for x in(-46,2,50,98): m.box(x,x+6,0,D,-15,0,"#d9b877","#8a6a35")
m.box(-26,110,0,D,0,1.4,"#f0dcb0","#a8864a",.5,lambda:[m.lin([[(-26,y,1.4),(110,y,1.4)] for y in range(10,D,10)],"#b8955a",.6)])
m.box(-8,110,0,D,1.4,1.9,AZ,AZ);m.box(8,110,4,D,1.9,7.4,"@eps","#7fb0cc");m.box(8,110,0,4,1.9,7.4,MAD,"#8a6a35")
m.box(24,110,-13,D,7.4,7.9,"#2b2d31","#111")
for x in(30,56,82,104): m.box(x,x+4,0,D,7.9,10.4,MAD,"#8a6a35")
Y=[20+30*k for k in range(4)]
m.box(44,112,-2,2.5,10.4,15,"#c79a50","#7a5a26")
for y in Y: m.box(44,112,y,y+4.5,10.4,13.4,"#c79a50","#7a5a26")
def tejas():
  o=[];x0,x1=62,112;C="#c2603a"
  for k,y in enumerate(Y):
    a,b=y-38,y+6;za,zb=15.4,13.4;t=2;n=(x1-x0)//12.5;xs=[x0+12.5*i for i in range(int(n)+1)]
    o.append(m.face([(x1,a,za),(x1,b,zb),(x1,b,zb+t),(x1,a,za+t)],C,"#6b2c12",.6,.17))
    o.append(m.face([(x0,a,za+t),(x1,a,za+t),(x1,b,zb+t),(x0,b,zb+t)],C,"#6b2c12",.6,0))
    o.append(m.face([(x0,a,za),(x1,a,za),(x1,a,za+t),(x0,a,za+t)],C,"#6b2c12",.6,.1))
    o.append(m.lin([[(x,a,za),(x,a,za+t),(x,b,zb+t)] for i,x in enumerate(xs[1:-1],1) if i%2==0],"#6b2c12",1.2))
    o.append(m.lin([[(x+q,a,za+t),(x+q,b,zb+t)] for x in xs[:-1] for q in(4,8)],"#9a4526",.6))
  return o
m.comp(62,112.1,-18,D-4,15.001,15.45,tejas)
m.box(61,113,D-14,D+4,15.5,19.5,"#a94f2c","#6b2c12")
m.box(26,114,-27,-10,-1,-.4,"#7c8a99","#334155");m.box(26,114,-27,-26.4,-.4,11,"#7c8a99","#334155");m.box(26,114,-10.6,-10,-.4,7,"#7c8a99","#334155")
m.lab("l",(-43,20,0),"Cabio, sección","según cálculo");m.lab("l",(-18,46,1.4),"Machimbre");m.lab("l",(0,54,1.9),"Barrera de vapor");m.lab("l",(15,60,7.4),"Aislación térmica","rígida");m.lab("l",(26.5,70,7.9),"Barrera de agua","y viento");m.lab("l",(32,84,10.4),"Alfajía en el sentido","de la pendiente");m.lab("l",(48,Y[3]+2,13.4),"Clavadera: traba la teja");m.lab("l",(32,-27,3),"Canaleta")
m.lab("r",(106,D-4,19.5),"Cumbrera");m.lab("r",(100,64,16.6),"Cada teja monta","sobre la de abajo");m.lab("r",(112,14,16),"Pendiente ≥ 30 %");m.save("CUB-TEJ")
