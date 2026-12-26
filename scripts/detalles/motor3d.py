"""Motor de vistas 3D en proyección oblicua: piezas en cm, orden de dibujo y rótulos."""
SVG3D = {}
BR="#d98a66";BS="#8f4f35";MO="#d9cfc2";HI="#5b6470";GR="#cfcabd";AZ="#1d4ed8";ED="#5b5148";MAD="#e2bd7a"
PT='''<pattern id="K-nat" width="18" height="18" patternUnits="userSpaceOnUse"><rect width="18" height="18" fill="#cdb98f"/><path d="M2 6l5 5M10 2l4 4M9 13l5 3" stroke="#a08a60" stroke-width="1"/></pattern><pattern id="K-con" width="18" height="16" patternUnits="userSpaceOnUse"><rect width="18" height="16" fill="#dcdcd8"/><path d="M3 4l4-2 2 3-4 2zM11 10l4-1 1 4-4 0z" fill="#c08f78"/><circle cx="4" cy="12" r="1" fill="#888"/><circle cx="14" cy="4" r="1" fill="#888"/></pattern><pattern id="K-ha" width="14" height="14" patternUnits="userSpaceOnUse"><rect width="14" height="14" fill="#c9ccd0"/><circle cx="3" cy="4" r="1.2" fill="#969ba1"/><circle cx="10" cy="10" r="1.6" fill="#a5aab0"/></pattern><pattern id="K-lana" width="14" height="10" patternUnits="userSpaceOnUse"><rect width="14" height="10" fill="#f8dc7c"/><path d="M0 5Q3.5 -2 7 5T14 5" fill="none" stroke="#d2ab38" stroke-width=".9"/></pattern><pattern id="K-eps" width="10" height="10" patternUnits="userSpaceOnUse"><rect width="10" height="10" fill="#e6f1f8"/><circle cx="3" cy="3" r="2" fill="none" stroke="#9cc3da" stroke-width=".7"/><circle cx="8" cy="8" r="2" fill="none" stroke="#9cc3da" stroke-width=".7"/></pattern>'''
class M:
  def __init__(s,key,S,title,kx=.5,ky=.34,slope=0): s.k=key;s.S=S;s.t=title;s.kx=kx;s.ky=ky+slope;s.it=[];s.lb=[]
  def pr(s,x,y,z): return (s.S*(x+s.kx*y),-s.S*(z+s.ky*y))
  def ext(s,prof,y0,y1,f,st=ED,sw=.5,dec=None,nom=None):   # perfil convexo xz, antihorario
    a=sum(p[0]*q[1]-q[0]*p[1] for p,q in zip(prof,prof[1:]+prof[:1]))
    if a<0: prof=prof[::-1]
    s.it.append(dict(p=prof,y=(y0,y1),f=f,st=st,sw=sw,d=dec,o=None))
  def box(s,x0,x1,y0,y1,z0,z1,f,st=ED,sw=.5,dec=None): s.ext([(x0,z0),(x1,z0),(x1,z1),(x0,z1)],y0,y1,f,st,sw,dec)
  def comp(s,x0,x1,y0,y1,z0,z1,fn): s.it.append(dict(p=[(x0,z0),(x1,z0),(x1,z1),(x0,z1)],y=(y0,y1),o=fn))
  def pol(s,P,f,st=ED,sw=.5,e=""):
    if f and f[0]=="@": f=f"url(#{s.k}-{f[1:]})"
    return '<path d="M'+"L".join(f"{a:.1f} {b:.1f}" for a,b in(s.pr(*q) for q in P))+f'Z" fill="{f}" stroke="{st}" stroke-width="{sw}" stroke-linejoin="round" {e}/>'
  def lin(s,Ls,st="#a8583a",sw=.4,e=""): return '<path d="'+"".join("M"+"L".join(f"{a:.1f} {b:.1f}" for a,b in(s.pr(*q) for q in L)) for L in Ls)+f'" fill="none" stroke="{st}" stroke-width="{sw}" {e}/>'
  def mul(s,Ps,f,st="none",sw=0): return '<path d="'+"".join("M"+"L".join(f"{a:.1f} {b:.1f}" for a,b in(s.pr(*q) for q in L))+"Z" for L in Ps)+f'" fill="{f}" stroke="{st}" stroke-width="{sw}"/>'
  def face(s,P,f,st,sw,sh): return s.pol(P,f,st,sw)+(s.pol(P,"#000","none",0,f'fill-opacity="{sh}"') if sh else "")
  def draw(s,i):
    if i["o"]: return "".join(i["o"]())
    p=i["p"];y0,y1=i["y"];r=""
    for a,b in zip(p,p[1:]+p[:1]):
      nx,nz=b[1]-a[1],a[0]-b[0]
      if nx*s.kx+nz*s.ky>1e-9:
        L=(nx*nx+nz*nz)**.5; r+=s.face([(a[0],y0,a[1]),(b[0],y0,b[1]),(b[0],y1,b[1]),(a[0],y1,a[1])],i["f"],i["st"],i["sw"],round(.17*max(0,nx/L),2))
    r+=s.face([(x,y0,z) for x,z in p],i["f"],i["st"],i["sw"],.04)
    if i["d"]: r+="".join(i["d"]())
    return r
  def before(s,A,B):
    if A["y"][0]>=B["y"][1]-1e-6: return True
    for P in(A["p"],B["p"]):
      for a,b in zip(P,P[1:]+P[:1]):
        n=(b[1]-a[1],a[0]-b[0]);k=n[0]*s.kx+n[1]*s.ky
        if abs(k)<1e-9: continue
        if k<0: n=(-n[0],-n[1])
        if max(n[0]*x+n[1]*z for x,z in A["p"])<=min(n[0]*x+n[1]*z for x,z in B["p"])+1e-4: return True
    return False
  def lab(s,side,pt,*t): s.lb.append((side,s.pr(*pt),t))
  def save(s,name,W=660):
    n=len(s.it);bb=[]
    for i in s.it:
      q=[s.pr(x,y,z) for x,z in i["p"] for y in i["y"]];bb.append((min(a for a,_ in q),max(a for a,_ in q),min(b for _,b in q),max(b for _,b in q)))
    dep=[set() for _ in range(n)]
    for i in range(n):
      for j in range(i):
        a,b=bb[i],bb[j]
        if a[0]<b[1]-.01 and b[0]<a[1]-.01 and a[2]<b[3]-.01 and b[2]<a[3]-.01:
          ij,ji=s.before(s.it[i],s.it[j]),s.before(s.it[j],s.it[i])
          if ij and not ji: dep[j].add(i)
          elif ji and not ij: dep[i].add(j)
          elif not ij and not ji: print(name,"INTERSECCION",s.it[i]["p"],s.it[i]["y"],s.it[j]["p"],s.it[j]["y"])
    left=set(range(n));body=""
    while left:
      r=[i for i in sorted(left) if not dep[i]&left]
      if not r: print(name,"CICLO",len(left)); r=[min(left,key=lambda i:len(dep[i]&left))]
      for i in r: body+=s.draw(s.it[i])
      left-=set(r)
    X0,X1=min(b[0] for b in bb),max(b[1] for b in bb);Y0,Y1=min(b[2] for b in bb),max(b[3] for b in bb)
    w=X1-X0; m=24+5.5*max(len(q) for l in s.lb for q in l[2]); W=round(w+2*m); m=(W-w)/2; dx=m-X0; out="";ys=[]
    for sd in"lr":
      L=sorted([l for l in s.lb if l[0]==sd],key=lambda l:l[1][1]);pos=[]
      for l in L:
        h=12*len(l[2])+8; y=l[1][1]+3-(8 if sd else 0); pos.append([y,h])
      for _ in range(200):
        for i in range(len(pos)-1):
          g=pos[i][0]+pos[i][1]-pos[i+1][0]
          if g>0: pos[i][0]-=g/2;pos[i+1][0]+=g/2
      x=(m-16) if sd=="l" else W-m+16
      for (y,h),(_,(px,py),t) in zip(pos,L):
        ys+=[y-10,y+h-16];k=1 if sd=="l" else -1
        out+=f'<path d="M{x+3*k:.1f} {y-3.5:.1f}L{px+dx:.1f} {py:.1f}" stroke="#555" stroke-width=".8" fill="none"/><circle cx="{px+dx:.1f}" cy="{py:.1f}" r="2.2" fill="#ea580c" stroke="#fff" stroke-width=".6"/>'
        for q,tt in enumerate(t): out+=f'<text class="lbl" x="{x:.1f}" y="{y+12*q:.1f}" text-anchor="{"end" if sd=="l" else "start"}">{tt}</text>'
    top=min(ys+[Y0])-10;H=max(ys+[Y1])+10-top
    v=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 {top:.0f} {W} {H:.0f}" role="img" aria-label="{s.t}"><defs>{PT.replace("K-",s.k+"-")}</defs><style>.lbl{{font:10.5px Arial,Helvetica,sans-serif;fill:#333}}</style><g transform="translate({dx:.1f} 0)">{body}</g>{out}</svg>'
    SVG3D[name]=v
  # hilada de ladrillos a lo largo de y
  def hilada(s,x0,x1,z0,h,st,D,off,largo,junta,mode):
    e=[st];y=off
    while y<D:
      if y>st+2.5:e.append(y)
      y+=largo+junta
    e.append(D)
    for i,(a,b) in enumerate(zip(e,e[1:])):
      ult=b>=D; y1=b if ult else b-junta
      def dec(a=a,y1=y1,i=i):
        r=[];w=x1-x0
        if mode=="hueco":
          if i==0: r.append(s.mul([[(x0+w*(.08+.3*p),a,z0+h*(.08+.3*q)),(x0+w*(.32+.3*p),a,z0+h*(.08+.3*q)),(x0+w*(.32+.3*p),a,z0+h*(.32+.3*q)),(x0+w*(.08+.3*p),a,z0+h*(.32+.3*q))] for p in range(3) for q in range(3)],"#7d3f28"))
          r.append(s.lin([[(x1,a,z0+h*q/6),(x1,y1,z0+h*q/6)] for q in range(1,6)]))
        return r
      s.box(x0,x1,a,y1,z0,z0+h,BR,BS,.6,dec)
      if not ult: s.box(x0,x1,y1,b,z0,z0+h,MO,"#a39d90",.4)
  def muro(s,x0,x1,z,n,D,mode,st0=0,paso=9):
    h,lg,j=(18,33,1.2) if mode=="hueco" else(5,25,1.5)
    for k in range(n):
      st=st0+k*paso
      s.hilada(x0,x1,z,h,st,D,(lg+j if k%2==0 else (lg+j)/2),lg,j,mode); z+=h
      if k<n-1: s.box(x0,x1,st+paso,D,z,z+j,MO,"#a39d90",.4); z+=j
    return z
