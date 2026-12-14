"""Verify static x64 PE contents and section-relative references without executing Windows code."""
from pathlib import Path
import struct as S
from hashlib import sha256
b=Path('build')
e=(b/'BibblePaper.exe').read_bytes()
ui=(b/'BibblePaper.html').read_bytes()
icon=(b/'icon.png').read_bytes()
word=lambda buf,off:S.unpack_from('<H',buf,off)[0]
dword=lambda buf,off:S.unpack_from('<I',buf,off)[0]
pe=dword(e,60);opt=pe+24;start=opt+word(e,pe+20)
assert e[:2]==b'MZ' and e[pe:pe+4]==b'PE\0\0' and word(e,pe+4)==0x8664 and word(e,opt)==0x20b
assert word(e,opt+68)==2
ss={}
for i in range(word(e,pe+6)):
 off=start+i*40;name=e[off:off+8].strip(b'\x00').decode()
 ss[name]=S.unpack_from('<IIII',e,off+8)
def pos(addr):
 for _,(size,base,stored,raw) in ss.items():
  if base<=addr<base+size and addr-base<stored:return addr-base+raw
 raise ValueError(addr)
def cstr(p):return e[p:e.index(b'\x00',p)].decode()
imports={}
off=pos(dword(e,opt+120))
while dword(e,off+12):
 dll=cstr(pos(dword(e,off+12))).split('.')[0];adr=dword(e,off+16)
 while dword(e,pos(adr)):
  imports[cstr(pos(dword(e,pos(adr)))+2)]=(dll,adr);adr+=8
 off+=20
assert sorted(imports)==sorted(r.split('=')[0] for r in (b/'app.def').read_text().splitlines()[1:])
assert e.count(ui)==1 and e.count(icon)==2
for label,blob in [('html',ui),('icon',icon)]:
 n,base,_,raw=ss['.rdata']
 r=base+e.index(blob)-raw
 ss[label+'Start']=(0,r,0,0);ss[label+'End']=(0,r+len(blob),0,0)
a=(b/'app.o').read_bytes()
sh=S.unpack_from('<Q',a,40)[0];count,stidx=S.unpack_from('<HH',a,60)
sections=[S.unpack_from('<IIQQQQIIQQ',a,sh+64*i) for i in range(count)]
def sname(idx,k=0):
 p=sections[idx][4]+k;return a[p:a.index(b'\0',p)].decode()
def section(i):return sname(stidx,sections[i][0])
reln=0
for s in sections:
 if s[1]!=4:continue
 for at in range(s[4],s[4]+s[5],24):
  off,inf,add=S.unpack_from('<QQq',a,at)
  st=sections[s[6]];entry=st[4]+(inf>>32)*24
  sym,typ,vis,idx,value=S.unpack_from('<IBBHQ',a,entry)
  key=section(idx) if typ==3 else sname(st[6],sym)
  fix=ss[section(s[7])][1]+off
  target=fix+S.unpack_from('<i',e,pos(fix))[0]-add
  if key in ss:assert target==ss[key][1]+value,(key,hex(target),value)
  elif key in imports:
   p=pos(target);assert e[p:p+2]==b'\xff\x25' and target+6+S.unpack_from('<i',e,p+2)[0]==imports[key][1],key
  else:raise ValueError(key)
  reln+=1
print(len(imports),'imports and',reln,'machine code references verified. Embedded HTML identical.')
print('SHA256',sha256(e).hexdigest())
