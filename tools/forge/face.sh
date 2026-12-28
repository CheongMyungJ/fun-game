# 얼굴·머리만 빠르게: 임시 자리에 만들어 packf 로 묶고 찍는다
. ${FORGE:-/tmp/forge}/bl/env.sh; O=$OUT; T=$S/bl/tmpo; mkdir -p $T; cp $O/body_ao.npy $T/; [ -s $T/headband.pkl ] || cp $O/headband.pkl $T/; cd $T
OUT=$T $PY $F/body.py | tail -1; OUT=$T $PY $F/hair.py | tail -1
sed "s#D = f'{OUT}/pack'#D = '$O/packf'#; s#for w in ('cloth', 'hard'):#for w in ():#g; s#os.path.dirname(os.path.abspath(__file__))#'$F'#" $F/pack.py > $S/bl/packf.py; OUT=$T $PY $S/bl/packf.py | tail -1 | cut -c1-60
cd $S/view; B="stage=0&face=1&pack=/packf&env=forest&fov=24&$1"
timeout 80 node shot.cjs "[[\"$S/view/a1.png\",\"$B&cam=0.0,1.68,1.3&look=0,1.64,0\",640,800,1],[\"$S/view/a2.png\",\"$B&cam=0.75,1.7,1.0&look=0.02,1.64,0\",640,800,1]]"; python3 $S/fest/sheet.py a.png 2 a1.png a2.png
