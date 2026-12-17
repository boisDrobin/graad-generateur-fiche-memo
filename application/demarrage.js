const attente=document.getElementById('attente');
try{
  await import('./app.js');
}catch(e){
  attente.textContent='Impossible de charger l’application. Vérifiez les fichiers de l’application puis rechargez la page. '+e.message;
}
