"""Trazos comunes de los cortes 2D y los cortes de azotea, chapa y losa de viguetas."""
SVG = {}
PAT='''<pattern id="{k}-con" width="18" height="16" patternUnits="userSpaceOnUse"><rect width="18" height="16" fill="#dcdcd8"/><path d="M3 4l4-2 2 3-4 2zM11 10l4-1 1 4-4 0z" fill="#c08f78"/><circle cx="4" cy="12" r="1" fill="#888"/><circle cx="14" cy="4" r="1" fill="#888"/></pattern><pattern id="{k}-ha" width="14" height="14" patternUnits="userSpaceOnUse"><rect width="14" height="14" fill="#c9ccd0"/><circle cx="3" cy="4" r="1.2" fill="#969ba1"/><circle cx="10" cy="10" r="1.6" fill="#a5aab0"/></pattern><pattern id="{k}-lana" width="14" height="10" patternUnits="userSpaceOnUse"><rect width="14" height="10" fill="#fbe9a6"/><path d="M0 5Q3.5 -2 7 5T14 5" fill="none" stroke="#cfa93a" stroke-width="1"/></pattern><pattern id="{k}-eps" width="10" height="10" patternUnits="userSpaceOnUse"><rect width="10" height="10" fill="#eef6fb"/><circle cx="3" cy="3" r="2" fill="none" stroke="#9cc3da" stroke-width=".7"/><circle cx="8" cy="8" r="2" fill="none" stroke="#9cc3da" stroke-width=".7"/></pattern>'''
class V:
  def __init__(s,k,w,h,t): s.k=k;s.w=w;s.h=h;s.t=t;s.o=[]
  def P(s,p,f="none",st="#666",sw=1,e=""):
    d=p if isinstance(p,str) else "M"+"L".join(f"{round(a,1)} {round(b,1)}" for a,b in p)+("Z" if f!="none" else "")
    if f.startswith("@"): f=f"url(#{s.k}-{f[1:]})"
    s.o.append(f'<path d="{d}" fill="{f}" stroke="{st}" stroke-width="{sw}" {e}/>')
  def R(s,x,y,w,h,f,st="#666",sw=.8): s.P([(x,y),(x+w,y),(x+w,y+h),(x,y+h)],f,st,sw)
  def C(s,x,y,r,f="#222"): s.o.append(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{f}"/>')
  def T(s,x,y,t,a="middle",c="lbl"): s.o.append(f'<text class="{c}" x="{x}" y="{y}" text-anchor="{a}">{t}</text>')
  def L(s,x,y,px,py,*t,a="middle"):
    n=len(t); up=py>y
    y0=y+(n-1)*12+4 if up else y-10
    if a=="middle": s.P([(x,y0),(px,py)],sw=.8,st="#777")
    else:
      q=x-3 if a=="start" else x+3; s.P([(q,y-3.5),(px,py)],sw=.8,st="#777")
    s.C(round(px,1),round(py,1),2,"#ea580c")
    for i,q in enumerate(t): s.T(x,y+i*12,q,a)
  def D(s,x0,x1,y,t):
    s.P(f"M{x0} {y}H{x1}M{x0} {y-5}V{y+5}M{x1} {y-5}V{y+5}",st="#555"); s.T((x0+x1)/2,y+14,t,c="dim")
  def save(s,n):
    v=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {s.w} {s.h}" role="img" aria-label="{s.t}"><defs>{PAT.replace("{k}",s.k)}</defs><style>.lbl{{font:10.5px Arial,Helvetica,sans-serif;fill:#333}}.dim{{font:10.5px Arial,Helvetica,sans-serif;fill:#555}}</style>'+"".join(s.o)+'</svg>'
    SVG[n]=v
# 1 losa de viguetas
v=V("lv",590,330,"Corte de losa de viguetas pretensadas con bloque cerámico");z0=215;S=4.2;X=[85,295,505]
Z=lambda z:z0-S*z
v.R(60,Z(17),470,17*S,"@ha","none",0)
for a,b in zip(X,X[1:]):
  p=[(a+6.3*S,Z(0)),(b-6.3*S,Z(0)),(b-6.3*S,Z(4.2)),(b-4*S,Z(4.2)),(b-4*S,Z(10)),(b-6*S,Z(12)),(a+6*S,Z(12)),(a+4*S,Z(10)),(a+4*S,Z(4.2)),(a+6.3*S,Z(4.2))]
  v.P(p,"#d98a66","#8f4f35",1)
  w=(b-a-15.5*S)/4
  for i in range(4):
    for zz in(1.2,6.6): v.R(a+7.4*S+i*(w+.25*S),Z(zz+4.2),w-.4*S,4.2*S,"#f7dfd2","#b46f50",.6)
for x in X:
  v.P([(x-6*S,Z(0)),(x+6*S,Z(0)),(x+6*S,Z(3)),(x+4.5*S,Z(4)),(x+2*S,Z(4.6)),(x+2*S,Z(9.5)),(x-2*S,Z(9.5)),(x-2*S,Z(4.6)),(x-4.5*S,Z(4)),(x-6*S,Z(3))],"#9aa3ac","#4b5563",1)
  for q in(-3.4,0,3.4): v.C(round(x+q*S,1),round(Z(1.6),1),1.8)
  v.C(x,round(Z(8.3),1),1.8)
v.R(20,Z(17)-2,40,17*S+4,"#fff","none",0); v.R(530,Z(17)-2,40,17*S+4,"#fff","none",0)
v.P(f"M60 {Z(17):.1f}H530",st="#555",sw=1.2)
v.P(f"M65 {Z(14.5):.1f}H525",st="#1f2937",sw=1.6)
for x in range(80,525,63): v.C(x,round(Z(14.5)-2,1),1.7)
for x in(60,530): v.P(f"M{x} {Z(17)-8:.1f}V{Z(8)-6:.1f}l-5 4 10 6-5 4V{Z(0)+8:.1f}",st="#555")
v.L(120,60,150,Z(14.5),"Malla electrosoldada","con recubrimiento"); v.L(290,60,250,Z(15.8),"Capa de compresión 5 cm"); v.L(460,60,295+3.3*S,Z(7),"Nervio lleno de hormigón","junto con la capa")
v.L(190,268,190,Z(.6),"Bloque cerámico apoyado","en las alas de la vigueta"); v.L(400,268,302,Z(2.4),"Vigueta pretensada","según tabla del fabricante")
v.D(85,295,308,"entre ejes ≈ 0,50 m")
v.P(f"M548 {Z(17):.1f}V{Z(0):.1f}M543 {Z(17):.1f}H553M543 {Z(0):.1f}H553",st="#555"); v.T(570,Z(8),"17 cm",c="dim")
v.save("HA-LOS")
# 2 azotea
v=V("az",590,400,"Corte de azotea con membrana, aislación térmica y desagüe");
losa=300
v.R(110,losa,410,42,"@ha")
v.P(f"M110 {losa-2}H452",st="#1d4ed8",sw=2.2)
v.R(110,losa-19,342,16,"@eps","#9cc3da")
E=355  # embudo eje
def yc(x): return 262-(abs(x-E)-14)*.13 if abs(x-E)>14 else 262
xs=[110,E-14]; xd=[E+14,452]
for a,b in(xs,xd):
  v.P([(a,281),(b,281),(b,yc(b)),(a,yc(a))],"@con")
  v.P([(a,yc(a)),(b,yc(b)),(b,yc(b)-9),(a,yc(a)-9)],"#cfcabd","#8d887c",.6)
# parapeto a la derecha
v.R(452,110,48,190,"#d98a66","#8f4f35",1)
for i,y in enumerate(range(119,300,10)):
  v.P(f"M452 {y}H500",st="#f1e0d5",sw=2)
v.R(446,98,60,12,"#c9ccd0","#70757b")
# embudo
v.R(E-14,253,28,28,"#cfcabd","none",0); v.R(E-7,281,14,75,"#fff","#4b5563",1.2); v.P([(E-20,253),(E+20,253),(E+7,281),(E-7,281)],"#6b7280","#374151",1)
v.P([(E-14,252),(E-8,238),(E+8,238),(E+14,252)],"none","#374151",1.6); v.P(f"M{E-5} 238L{E-7} 252M{E} 238V252M{E+5} 238L{E+7} 252",st="#374151",sw=1.2)
# media caña + membrana: aguas arriba solapa sobre la de abajo
v.P([(452,yc(452)-9),(436,yc(436)-9),(446,yc(452)-15),(452,yc(452)-25)],"#cfcabd","#8d887c",.6)
m=lambda x:yc(x)-10.5
v.P(f"M{E-16} 252L{225} {m(225):.1f}",st="#111",sw=3)
v.P(f"M{252} {m(252)-3.2:.1f}L{225} {m(225)-3.2:.1f}L215 {m(215):.1f}L{110} {m(110):.1f}",st="#111",sw=3)
v.P(f"M{E+16} 252L{434} {m(434):.1f}L445 {m(452)-6:.1f}L450.4 {m(452)-17:.1f}V165H458",st="#111",sw=3)
v.P(f"M130 {m(130)-16:.1f}L190 {m(190)-16:.1f}m-8 -4.5l8 4.5-8.5 2.5",st="#2563eb",sw=1.4); v.T(160,m(130)-24,"pendiente ≥ 2 %",c="dim")
v.P(f"M432 {m(432)-18:.1f}L402 {m(402)-18:.1f}m6 -6l-6 6 8 2",st="#2563eb",sw=1.4)
v.P(f"M225 {m(225)-13:.1f}V{m(225)-3:.1f}M252 {m(252)-15:.1f}V{m(252)-5:.1f}M225 {m(225)-9:.1f}L252 {m(252)-10:.1f}",st="#555")
v.L(238,150,239,m(239)-12,"Solape ≥ 10 cm: el paño de arriba","monta sobre el de abajo")
v.L(355,196,E,236,"Embudo con rejilla,","en el punto más bajo")
v.L(395,70,450.4,190,"Babeta ≥ 20 cm sobre","media caña, embutida","en el muro")
v.L(95,205,122,m(122)-3,"Membrana 4 mm","+ imprimación",a="end"); v.L(95,243,120,yc(120)-4.5,"Carpeta 2,5 cm",a="end"); v.L(95,267,125,256,"Contrapiso",a="end");v.T(95,279,"con pendiente","end")
v.L(95,303,128,289,"Aislación térmica",a="end"); v.L(95,323,135,298,"Barrera de vapor",a="end"); v.L(95,347,130,325,"Losa",a="end")
v.L(300,385,E,345,"Bajada pluvial"); v.L(545,84,500,103,"Cubremuro","con goterón")
v.save("CUB-MEM")
# 3 chapa
import math
v=V("ch",590,400,"Corte de cubierta de chapa en el sentido de la pendiente y corte transversal")
sl=.15;ang=math.atan(sl);c,s=math.cos(ang),math.sin(ang);O=(105,215)
def g(u,n): return (O[0]+u*c-n*s*1.0, O[1]-u*s-n*c)
def q(u0,u1,n0,n1,f,st="#666",sw=.8): v.P([g(u0,n0),g(u1,n0),g(u1,n1),g(u0,n1)],f,st,sw)
q(12,400,0,10,"@lana","#b9962f"); v.P([g(12,-1),g(400,-1)],"none","#1d4ed8",2)
q(-12,408,10,20,"#a9b4bf","#374151",1); v.P([g(-12,12.5),g(408,12.5)],"none","#66717d",.8)
for u in(25,145,265,385):
  p=[(u+9,-7),(u+9,-2),(u-9,-2),(u-9,-36),(u+9,-36),(u+9,-31)]
  v.P([g(*a) for a in p],"none","#334155",2.6)
  v.P([g(u,25),g(u,-8)],"none","#111",1.6); v.P([g(u-5,21.5),g(u+5,21.5)],"none","#111",3)
# cumbrera
a,b,d=g(385,24),g(418,24),g(418,8)
v.P([g(372,22),g(416,24),(g(416,24)[0]+26,g(416,24)[1]+9)],"none","#7c2d12",2.6)
# canaleta
x,y=g(-12,10); v.P(f"M{x+8:.1f} {y+4:.1f}V{y+34:.1f}H{x-22:.1f}V{y+6:.1f}h-4",st="#475569",sw=2.4)
v.L(120,120,g(25,22)[0],g(25,22)[1],"Tornillo con arandela,","fijado a la correa"); v.L(265,95,g(200,18)[0],g(200,18)[1],"Chapa: los canales bajan","en el sentido de la pendiente")
v.L(470,95,g(400,24)[0],g(400,24)[1],"Cumbrera"); v.L(175,268,g(90,4)[0],g(90,4)[1],"Aislación térmica"); v.L(310,250,g(205,-1)[0],g(205,-1)[1],"Barrera de vapor","(cara interior)")
v.L(425,235,g(265,-20)[0],g(265,-20)[1],"Correa C, separación","según cálculo"); v.L(55,300,x-8,y+34,"Canaleta")
v.P("M505 188L555 180.5m-44 .5l-6 7 8.5 2",st="#2563eb",sw=1.4); v.T(530,206,"pendiente ≥ 10 %",c="dim")
v.T(20,60,"CORTE EN EL SENTIDO DE LA PENDIENTE","start","dim"); v.T(20,322,"CORTE TRANSVERSAL","start","dim")
yy=362; pts=[(200,yy)]
xx=200
for i in range(5): pts+=[(xx+18,yy),(xx+26,yy-14),(xx+44,yy-14),(xx+52,yy)]; xx+=60
pts+=[(xx+10,yy)]
v.R(200,yy+2,310,9,"@lana","#b9962f"); v.P(f"M200 {yy+12.5}H510",st="#1d4ed8",sw=2); v.R(200,yy+14,310,9,"#cbd5e1","#334155",1)
v.P(pts,"none","#374151",2.2)
for k in(0,2,4): v.P(f"M{235+60*k} {yy-19}V{yy+21}M{231+60*k} {yy-15.5}h8",st="#111",sw=1.8)
v.L(150,358,235,yy-14,"Tornillo en la cresta",a="end")
v.save("CUB-CHA")
