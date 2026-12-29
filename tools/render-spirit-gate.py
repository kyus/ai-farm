# 🌀 이끼 돌문의 둥근 회오리 (public/portal.js 의 그림)
# blender -b -P tools/render-spirit-gate.py -- <out 폴더> <door|opendoor|path> <한 바퀴 장 수 48> <장 번호들|all> <px 1>
# door 48장 = 끝없이 도는 장면 · opendoor 0~23 = 한 점에서 커지는 장면(24째 장은 door 의 24째 장으로 이어짐) · path 0 = 바닥에 고인 빛
# 그다음 돌문 그림(moss-gate.webp)의 오른쪽 기둥·윗돌이 가리는 곳을 지우고 0.6 배로 줄여 8열 시트로 묶음
import bpy, sys, math, os, numpy as np
out,layer,NF,which,PX=sys.argv[sys.argv.index('--')+1:][:5]; NF=int(NF); PX=float(PX); TAU=2*math.pi
def lin(h): v=np.array([int(h[i:i+2],16)/255 for i in (1,3,5)]); return np.where(v<=.04045,v/12.92,((v+.055)/1.055)**2.4)
sc=bpy.context.scene
for o in list(bpy.data.objects): bpy.data.objects.remove(o,do_unlink=True)
sc.render.engine='BLENDER_EEVEE'; sc.render.film_transparent=True; sc.view_settings.view_transform='Standard'; sc.render.image_settings.color_mode='RGBA'; sc.eevee.taa_render_samples=24
# 게임과 같은 눈: X=i, Y=-j. 한 칸 = 가로 16 · 세로 8 (돌문 그림 1px = 1/8.32)
K=793/95.3; U=22.627*K # 그림 px / 단위
OPEN=layer.startswith('open'); layer=layer.replace('open','') # opendoor·openpath: 열리는 장면
BOX=dict(door=(140,236,500,836),path=(-240,540,520,980))[layer]; W,H=BOX[2]-BOX[0],BOX[3]-BOX[1]; O=(274,600) # O: 문바닥 왼쪽 끝 (X=0,Z=0)
cam=bpy.data.objects.new('c',bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera=cam; cam.data.type='ORTHO'; cam.data.ortho_scale=max(W,H)/U; cam.data.clip_end=200
e=math.radians(30); B=np.array([math.cos(e)/math.sqrt(2),-math.cos(e)/math.sqrt(2),math.sin(e)]); R=np.array([1,1,0])/math.sqrt(2); Up=np.cross(B,R)
cx,cy=(BOX[0]+BOX[2])/2-O[0],(BOX[1]+BOX[3])/2-O[1]; cam.location=(B*40+R*cx/U-Up*cy/U).tolist(); cam.rotation_euler=(math.radians(60),0,math.radians(45)); sc.render.resolution_x=round(W*PX); sc.render.resolution_y=round(H*PX)
def mat(name):
    m=bpy.data.materials.new(name); m.use_nodes=True; T=m.node_tree; N=T.nodes; N.clear(); L=T.links.new; a=N.new('ShaderNodeVertexColor'); a.layer_name='Col'; em=N.new('ShaderNodeEmission'); tr=N.new('ShaderNodeBsdfTransparent'); mx=N.new('ShaderNodeMixShader'); o=N.new('ShaderNodeOutputMaterial')
    L(a.outputs['Color'],em.inputs[0]); L(a.outputs['Alpha'],mx.inputs[0]); L(tr.outputs[0],mx.inputs[1]); L(em.outputs[0],mx.inputs[2]); L(mx.outputs[0],o.inputs[0]); m.surface_render_method='BLENDED'; return m
M=mat('light')
def grid(name,P,C,A): # P: (n,m,3)
    n,m=P.shape[:2]; idx=np.arange(n*m).reshape(n,m); F=np.stack([idx[:-1,:-1],idx[1:,:-1],idx[1:,1:],idx[:-1,1:]],-1).reshape(-1,4)
    me=bpy.data.meshes.new(name); me.vertices.add(n*m); me.vertices.foreach_set('co',P.astype('f4').ravel()); me.loops.add(F.size); me.loops.foreach_set('vertex_index',F.astype('i4').ravel()); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start',np.arange(0,F.size,4,dtype='i4')); me.update(calc_edges=True); a=me.color_attributes.new('Col','FLOAT_COLOR','POINT'); a.data.foreach_set('color',np.concatenate([C,A[...,None]],-1).astype('f4').ravel()); me.materials.append(M); o=bpy.data.objects.new(name,me); sc.collection.objects.link(o); return o
def fbm(seed,*X,f=1.,n=4,g=.55):
    r=np.random.default_rng(seed); v=0; a=1; s=0
    for _ in range(n): k=r.normal(size=(4,len(X)))*f; ph=r.uniform(0,TAU,4); v=v+a*np.mean([np.sin(sum(kk*x for kk,x in zip(k[i],X))+ph[i]) for i in range(4)],0); s+=a*.5; a*=g; f*=1.95
    return v/s
def ramp(cols,ps,t):
    t=np.clip(t,0,1); C=np.array([lin(c) for c in cols]); return np.stack([np.interp(t,ps,C[:,i]) for i in range(3)],-1)
sm=lambda a,b,x: (lambda q: q*q*(3-2*q))(np.clip((x-a)/(b-a),0,1))
def ribbon(P,w,C,A,prof=2.2): # 눈을 보는 띠. P (n,3), w·C·A 는 길이 방향
    T=np.gradient(P,axis=0); N=np.cross(T,B); N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-9; q=np.linspace(-1,1,9); PP=P[:,None]+N[:,None]*(w[:,None]*q)[...,None]; fall=(1-np.abs(q))**(1/prof)*(1-q*q); core=np.exp(-(q/.34)**2)
    CC=C[:,None]*(1-core[None,:,None]*.55)+(C[:,None]*.45+lin('#fff3b0')*.6)*core[None,:,None]*.55; grid('rib',PP,CC,np.clip(A[:,None]*fall,0,1))
GO=1. # 열린 정도 0~1
CX,CZ,RR=.74,.95,.97 # 문 사이 한가운데 · 회오리 반지름 (틀에 맞춰 자르지 않음: 둥글게 떠 있음)
GR=(['#04251f','#0a5140','#1c9560','#6fd873','#d3f58a','#fff3ad','#fffef2'],[0,.2,.42,.62,.78,.9,1])
def door(th):
    ct,st=math.cos(th),math.sin(th); nr,na=300,1080; rr=np.linspace(0,1,nr)**1.25*1.42+.004; aa=np.linspace(0,TAU,na); r,a=np.meshgrid(rr,aa,indexing='ij'); lr=np.log(r+.10); sp=(1-GO)*7*np.exp(-r*.7); Z0=GO if GO<1 else 1.
    def arm(m,tw,n,sd,f=1.): p=a+tw*lr+sp; q=m*p+n*th; return fbm(sd,np.cos(q)*f,np.sin(q)*f,lr*2.6*f,n=4) # m 갈래라 1/m 바퀴마다 제자리 → 끊김 없이 돎
    w=arm(3,1.9,2,41); p1=3*(a+1.9*lr+sp)+2*th; p2=5*(a+1.55*lr+sp)+3*th
    b1=.5+.5*np.sin(p1+w*1.5); b2=.5+.5*np.sin(p2+arm(5,1.55,3,43)*1.7); fil=np.clip(1-np.abs(np.sin(p1*.5+w*1.9+.6)),0,1)**7; fil2=np.clip(1-np.abs(np.sin(p2*.5+w*1.4)),0,1)**12; fine=arm(3,2.4,2,47,2.1)
    core=np.exp(-(r/.20)**1.5); halo=np.exp(-(r/.62)**1.6); t=.12+.32*halo+.27*b1**1.4*(.45+.75*halo)+.12*b2*(.3+.9*halo)+.07*fine
    dark=np.clip(1-np.abs(np.sin(p1*.5+w*1.9-.55)),0,1)**10*sm(.16,.4,r)*.20; t=np.maximum(t-dark+.36*fil*(.40+.9*halo)+.22*fil2*(.25+.9*halo),0); k=7; tq=(np.floor(t*k)+sm(.25,.75,t*k-np.floor(t*k)))/k; t=t*.45+tq*.55
    # 둥근 가장자리: 결마다 길이가 달라 꼬리처럼 흩어짐
    reach=.80+.20*b1+.11*b2+.07*fine+.10*fil; ed=reach-r; A=sm(-.02,.13,ed); wis=sm(.24,.0,ed)*A; t=t+.20*wis*(.4+.6*b1); C=ramp(*GR,np.clip(t+core*(.92+.06*math.sin(th)),0,1))
    late=np.clip(fil*1.1+fil2*.5,0,1)*sm(.36,.0,r-reach)*sm(1.36,1.0,r)*.85; A2=np.clip(np.maximum(A,late*sm(.62,.9,r)),0,1); C=np.where((late>A)[...,None],ramp(*GR,np.full_like(r,.70)),C) # 테 밖으로 뻗는 가는 꼬리
    if GO<1: h=np.clip((1-GO)*.75*np.exp(-(r/.55)**2),0,1); C=C*(1-h[...,None])+ramp(*GR,.86+.14*h)*h[...,None]
    R_=RR*r*Z0; X=CX+R_*np.cos(a); Z=CZ+R_*np.sin(a); Y=.42*Z0*np.exp(-(r/.38)**1.1)-.16*sm(.75,1.35,r); grid('surf',np.stack([X,Y,Z],-1),np.clip(C,0,1.1),A2)
    rg=np.random.default_rng(8)
    for k in range(16): # 빙글빙글 빨려 드는 빛 알갱이 (짧은 꼬리)
        q=(th/TAU+k/16+.03*rg.uniform())%1.; a0=rg.uniform()*TAU; R0=rg.uniform(.95,1.25); s=np.linspace(0,1,14); qq=np.clip(q-s*.075,0,1); rad=(R0*(1-qq)**1.1+.05); an=a0-TAU*qq**1.25; P=np.stack([CX+RR*rad*np.cos(an),-.12*(1-qq)+.40*np.exp(-(rad/.38)**1.1)-.02,CZ+RR*rad*np.sin(an)],-1); al=math.sin(math.pi*q)**.6*GO**3; w0=.021*rg.uniform(.7,1.3)*(1-.45*q)
        ribbon(P,w0*(1-s)**.7+.001,np.ones((14,1))*lin('#ffe98a'),(1-s)**.8*al,1.0); t_=np.linspace(0,TAU,19); g_=np.linspace(0,1,6)[:,None]
        for z,ca,c in ((2.6,.45,'#8be06a'),(1.,1.,'#fffce6')): D=(R[None,None]*np.cos(t_)[None,:,None]+Up[None,None]*np.sin(t_)[None,:,None])*(g_[...,None]*w0*z); grid('orb',P[0]+D+B*(.02 if z==1 else .01),np.ones((6,19,1))*lin(c),(1-g_)**(1.4 if z>1 else .4)*np.ones_like(t_)[None]*ca*al)
def path(th): # 바닥에 고인 둥근 빛
    r,a=np.meshgrid(np.linspace(0,1,80),np.linspace(0,TAU,160),indexing='ij'); X=CX+r*1.25*np.cos(a); D=.55+r*1.15*np.sin(a); f=(1-r)**1.2*(1-.0*r); grid('path',np.stack([X,-D,0*X],-1),ramp(['#3fc07a','#a9ea78','#fbf3a6'],[0,.55,1],f*1.05),np.clip(f*.80,0,.8))
fr=range(NF) if which=='all' else [int(x) for x in which.split(',')]
for f in fr:
    for o in list(bpy.data.objects):
        if o!=cam: me=o.data; bpy.data.objects.remove(o,do_unlink=True); bpy.data.meshes.remove(me)
    GO=min(1.,(f+1)/24)**.8 if OPEN else 1.; (door if layer=='door' else path)(TAU*f/NF); sc.render.filepath=f'{out}/{layer}-{f:03d}.png'; bpy.ops.render.render(write_still=True)
