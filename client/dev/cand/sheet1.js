(()=>{const M='1.x.x.....03100000000000',F='1.x.x.....13100000011111',four=(art)=>[['swordsman',M,'face','남자 앞'],['swordsman',M,'q','남자 비스듬히'],['archer',F,'face','여자 앞'],['archer',F,'q','여자 비스듬히']].map(([cls,look,view,t])=>({cls,look,view,t,art:art&&{...art,body:'slim',hair:cls==='archer'?{bang:'see',back:'pony'}:{bang:'down',back:'short'}}}));
return {title:'얼굴 후보',sub:'모두 게임 안의 실제 3D 모델입니다. A·B·C에는 새로 만든 머리카락이 함께 들어 있습니다.',w:300,h:330,rows:[
{name:'지금',now:1,desc:'넓적한 볼, 놀란 듯한 눈, 부리처럼 솟은 코, 투구 같은 머리',cells:four(null)},
{name:'A 맑은 인상',desc:'크고 맑은 눈, 작은 코와 입, 짧고 둥근 턱. 만화 같은 귀여움',cells:four({face:'A'})},
{name:'B 갸름한 미형',desc:'긴 눈매, 오뚝한 콧날, 갸름한 턱선. 웹툰 주인공 같은 얼굴',cells:four({face:'B'})},
{name:'C 강한 인상',desc:'치켜 올라간 눈, 짙은 눈썹, 뚜렷한 광대와 턱. 무사다운 얼굴',cells:four({face:'C'})}]}})()