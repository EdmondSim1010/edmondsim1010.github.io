# Turns the float32 charge density from vacuum.c into signed 8-bit, scaled so the strongest peaks just clip.
# python3 pack.py out.bin.t0.75 24 48 ../data/vacuum.bin
import sys,struct,array,base64
f,L,T,out=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),sys.argv[4]
a=array.array('f'); a.frombytes(open(f,'rb').read()); assert len(a)==L**3*T
s=sorted(abs(x) for x in a); hi=s[int(len(s)*.9995)]
b=bytes(max(1,min(255,round(128+127*max(-1,min(1,x/hi))))) for x in a)
open(out,'wb').write(b); print('median/peak %.3f'%(s[len(s)//2]/hi),'pos',sum(x>0 for x in a)/len(a),'Q %.2f'%sum(a),len(b))
