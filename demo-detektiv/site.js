(function(){var l=document.getElementById('lens'); if(!l) return; var h=l.querySelector('.hidden'), g=l.querySelector('.glass');
 function at(x,y){h.style.clipPath='circle(72px at '+x+'px '+y+'px)'; g.style.left=x+'px'; g.style.top=y+'px';}
 l.addEventListener('pointermove',function(e){var r=l.getBoundingClientRect(); l.classList.add('on'); at(e.clientX-r.left,e.clientY-r.top);});
 l.addEventListener('pointerleave',function(){l.classList.remove('on'); h.style.clipPath='circle(0 at 50% 50%)';});
 if(!matchMedia('(pointer:fine)').matches){var t=0; l.classList.add('on'); (function loop(){t+=0.012; var w=l.clientWidth,hh=l.clientHeight; at(w*0.5+Math.cos(t)*w*0.28, hh*0.55+Math.sin(t*1.6)*hh*0.22); requestAnimationFrame(loop);})();}
})();
document.querySelectorAll('form[data-demo]').forEach(function(f){f.addEventListener('submit',function(e){e.preventDefault();f.querySelector('.fields').style.display='none';f.querySelector('.sent').style.display='block';});});
