// Small, static task diagrams. No simulation runtime or mesh downloads.
function taskIcon(card,id){
 const ink='#293f4c',green='#51af8b',blue='#659ad5',orange='#fa944c',red='#e96956',white='#fffefa',gold='#f9c650';
 const oval=(x,y,w,h,c)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+w+'" ry="'+h+'" fill="'+c+'"/>';
 const group=(x,y,s)=>'<g transform="translate('+x+' '+y+')">'+s+'</g>';
 const path=(d,c)=>'<path d="'+d+'" fill="'+c+'"/>';
 const shadow=(x,y,w)=>'<g stroke="none" opacity=".09">'+oval(x+4,y,w,4,ink)+'</g>';
 const band=(d)=>'<path d="'+d+'" stroke="#243a50" opacity=".12" fill="#243a50"/>';
 const can=(x,y,c,r=13,h=31,label=true)=>shadow(x,y+2,r+4)+group(x,y,
  path('M-'+r+' -'+h+'h'+2*r+'V0q-'+r+' 8 -'+2*r+' 0z',c)+
  (label?path('M-'+r+' -17q'+r+' 7 '+2*r+' 0v8q-'+r+' 7 -'+2*r+' 0z',white):'')+
  band('M6 -'+h+'h'+(r-1-6)+'V0L6 2z')+oval(0,-h,r,4,c)+oval(0,-h,r-4,2,'#ffffff77'));
 const bottle=(x,y,c)=>shadow(x,y,17)+group(x,y,
  path('M-7-40h14v8l5 7V-1Q0 6-12-1v-24l5-7z',c)+path('M-12-22q12 6 24 0v14q-12 6-24 0z',white)+
  band('M6-30l5 7v21L6 0z')+path('M-8-43h16v7q-8 4-16 0z',white)+oval(0,-43,8,2,white)+oval(0,-14,4,4,c));
 const carton=(x,y,c)=>shadow(x,y,19)+group(x,y,
  path('M-14-37l8-10 14 3 6 8v33l-9 5-19-5z',white)+path('M-14-37l19 5v34l-19-5z',c)+
  path('M5-32l9-4v33L5 2z',c)+band('M5-32l9-4v33L5 2z')+path('M-6-47l14 3-3 12-19-5z',white)+
  path('M-14-23l19 5v9l-19-5z',white));
 const plate=(x,y)=>shadow(x,y+3,24)+oval(x,y,25,7,white)+oval(x,y,19,4,'#c9dfec');
 const cup=(x,y,c)=>group(x,y,path('M-11-24h22L9 0q-9 5-18 0z',c)+oval(0,-24,11,4,c)+oval(0,-24,8,2.5,'#658294'));
 const cards={
  breakfast:['#f8e9d7',carton(48,56,blue)+carton(79,63,orange)],
  condiments:['#e2efdf',bottle(46,57,green)+bottle(77,63,red)],
  'place-setting':['#e1eaf6',plate(38,53)+group(38,48,path('M-19-14h38Q15 3 0 3t-19-17z',ink)+oval(0,-14,19,6,'#627484')+oval(0,-14,16,4,'#334858'))+plate(87,61)+cup(87,57,gold)],
  'tea-clear':['#f2e4de',shadow(62,61,42)+path('M15 45L73 35l36 15v9L53 70 15 54z','#a5b7c5')+path('M15 45L73 35l36 15L53 62z','#d7e0e5')+cup(46,47,white)+cup(79,52,gold)],
  'shape-sort':['#e4efea',can(43,58,white,14,28,false)+shadow(80,60,20)+group(80,60,path('M-16-24L0-31l16 7v22L0 6-16-2z',white)+path('M0-17l16-7v22L0 6z','#c5d0d5')+path('M-16-24L0-17V6l-16-8z','#e9e7df'))],
  shelf:['#f0e8f5',can(30,56,orange,12,29)+can(61,56,red,12,29)+can(92,56,'#9381d5',12,29)]
 };
 const spec=cards[id];if(!spec)return;
 card.style.setProperty('--tint',spec[0]);
 const picture=document.createElement('div');picture.setAttribute('aria-hidden','true');
 picture.innerHTML='<svg class="mini" viewBox="0 0 124 82" stroke="'+ink+'" stroke-width="1.25" stroke-linejoin="round">'+spec[1]+'</svg>';
 card.append(picture);
}
