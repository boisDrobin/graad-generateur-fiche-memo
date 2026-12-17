const attente=document.getElementById('attente');
try{
  await import('./app.js');
}catch(e){
  attente.textContent='Impossible de charger l’application. Vérifiez votre connexion puis rechargez la page. '+e.message;
}
