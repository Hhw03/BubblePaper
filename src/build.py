"""Cross-build BubblePaper from an x86_64 GNU/Linux system using GCC and GNU binutils."""
from pathlib import Path
import re,struct as st,subprocess as sp
def run(s):
 print(s)
 sp.run(s.split(),check=True)
P=Path
P('build').mkdir(exist_ok=True)
run('node src/bundle.cjs')
run('node src/ball.cjs')
run('gcc -m64 -mabi=ms -fshort-wchar -mno-red-zone -fno-stack-protector -fno-asynchronous-unwind-tables -fno-unwind-tables -fno-ident -fno-jump-tables -fno-merge-constants -ffreestanding -fno-builtin -fpie -Os -Wall -c src/win.c -o build/app.o')
# Read ELF64 RELA entries (AMD64 PC32, PLT32 or ADDR64) before objcopy.
def convert(n):
 src=P('build/'+n+'.o')
 dest=src.with_suffix('.obj')
 e=src.read_bytes()
 sht=st.unpack_from('<Q',e,40)[0];ns,strings=st.unpack_from('<HH',e,60)
 sections=[st.unpack_from('<IIQQQQIIQQ',e,sht+64*i) for i in range(ns)]
 names=e[sections[strings][4]:];name=lambda i:names[sections[i][0]:].split(b'\0')[0]
 rel={}
 for s in sections:
  if s[1]==4:
   for off in range(s[4],s[4]+s[5],24):
    a,info,addend=st.unpack_from('<QQq',e,off)
    stype,svis,sidx=st.unpack_from('<BBH',e,sections[s[6]][4]+(info>>32)*24+4)
    rel[name(s[7]),a]=(info&0xffffffff,addend,name(sidx) if stype==3 else None)
 run('objcopy -R .note.GNU-stack -R .comment -O pe-x86-64 '+str(src)+' '+str(dest))
 c=bytearray(dest.read_bytes())
 symoff,nsym=st.unpack_from('<II',c,8)
 extra={}
 for j in range(st.unpack_from('<H',c,2)[0]):
  i=20+j*40
  sec=c[i:i+8].split(b'\0')[0];raw,tbl=st.unpack_from('<II',c,i+20)
  for k in range(st.unpack_from('<H',c,i+32)[0]):
   pos=tbl+10*k;addr=st.unpack_from('<I',c,pos)[0]
   t,v,sect=rel.pop((bytes(sec),addr));assert t in (1,2,4),(t,sec)
   if sect:
    if sect not in extra: extra[sect]=nsym+len(extra)
    st.pack_into('<I',c,pos+4,extra[sect])
   # COFF REL32 uses next instruction as its base. ELF PC32 uses the fixup address.
   st.pack_into('<H',c,pos+8,1 if t==1 else 4)
   st.pack_into('<q' if t==1 else '<i',c,raw+addr,v if t==1 else v+4)
 assert not rel
 for sect,num in extra.items():
  idx=next(j+1 for j in range(st.unpack_from('<H',c,2)[0]) if c[20+j*40:28+j*40].split(b'\0')[0]==sect)
  c[symoff+num*18:symoff+num*18]=st.pack('<8sIhHBB',sect,0,idx,0,3,0)
 st.pack_into('<I',c,12,nsym+len(extra))
 dest.write_bytes(c)
convert('app')
syms=sp.check_output(['nm','-u','build/app.o']).decode().split()
imports=['IMPORTS']
for line in P('src/win.c').read_text().splitlines():
 if line.startswith('// DLL '):lib=line[7:]
 if line.startswith('extern ') and '(' in line:
  sym=line.split('(')[0].split()[-1]
  if sym in syms:imports.append(sym+'='+lib+'.'+sym)
P('build/app.def').write_text('\n'.join(imports)+'\n')
# Native icon resource and group.
I=lambda *i:st.pack('<'+'I'*len(i),*i)
D=lambda n:st.pack('<IIHHHH',0,0,0,0,0,n)
E=lambda k,v:I(k,0x80000000|v)
img=P('build/icon.png').read_bytes()
grp=st.pack('<HHHBBBBHHIH',0,1,1,128,128,0,0,1,32,len(img),1)
rs=D(2)+E(3,32)+E(14,80)+D(1)+E(1,56)+D(1)+I(1033,128)+D(1)+E(1,104)+D(1)+I(1033,144)
assert len(rs)==128
rs+=I(180,len(img),0,0)+I(160,20,0,0)+grp+img
P('build/res.bin').write_bytes(rs)
P('build/assets.s').write_text('''.section .rdata,"a"
.global htmlStart, htmlEnd, iconStart, iconEnd
htmlStart:
.incbin "build/BubblePaper.html"
htmlEnd:
.balign 4
iconStart:
.incbin "build/icon.png"
iconEnd:
.section .rsrc,"a"
.incbin "build/res.bin"
''')
run('as build/assets.s -o build/assets.o')
convert('assets')
run('ld -mi386pep -e entry --subsystem windows --stack 4194304,65536 --no-insert-timestamp -s build/app.obj build/assets.obj build/app.def -o build/BubblePaper.exe')
exe=P('build/BubblePaper.exe')
buf=bytearray(exe.read_bytes());pe=st.unpack_from('<I',buf,60)[0];opt=pe+24
for i in range(st.unpack_from('<H',buf,pe+6)[0]):
 k=opt+st.unpack_from('<H',buf,pe+20)[0]+40*i
 if buf[k:k+5]==b'.rsrc':
  va,sz,raw=st.unpack_from('<III',buf,k+12)
  for off,v in [(128,180),(144,160)]:st.pack_into('<I',buf,raw+off,va+v)
st.pack_into('<I',buf,opt+64,0)
exe.write_bytes(buf)
