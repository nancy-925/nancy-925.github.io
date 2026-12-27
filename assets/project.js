(function(){
  // interactive diagrams: tap or hover a block to read about it
  document.querySelectorAll('.diagram').forEach(function(d){
    var cap=d.querySelector('.dcap');var nodes=d.querySelectorAll('.dnode');
    function show(n){nodes.forEach(function(x){x.classList.toggle('on',x===n)});
      cap.innerHTML='<h4>'+n.getAttribute('data-title')+'</h4><p>'+n.getAttribute('data-tip')+'</p>'}
    nodes.forEach(function(n){
      n.addEventListener('click',function(){show(n)});
      n.addEventListener('mouseenter',function(){if(matchMedia('(hover:hover)').matches)show(n)});
      n.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();show(n)}});
    });
  });
  // copy email
  var b=document.getElementById('copyMail'),note=document.getElementById('mailNote');
  if(b)b.addEventListener('click',function(){
    var t='nzou@stanford.edu';
    try{navigator.clipboard.writeText(t).then(function(){note.textContent='Copied: '+t},function(){note.textContent=t})}catch(e){note.textContent=t}
  });
  // reduced motion: don't autoplay videos
  if(matchMedia('(prefers-reduced-motion: reduce)').matches){document.querySelectorAll('video[autoplay]').forEach(function(v){v.removeAttribute('autoplay');v.pause()})}
})();
