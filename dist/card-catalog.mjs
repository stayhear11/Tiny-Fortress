import {CARDS,cardLines} from './reward-cards.mjs?v=0.16.15';

document.getElementById('cardEntries').innerHTML=Object.values(CARDS).map(card=>
  '<li data-type="'+card.type+'"><div><h2>'+card.name+'</h2>'+
  cardLines(card).map(line=>'<p>'+line+'</p>').join('')+'</div>'+
  '<img src="'+card.art+'" alt="" width="256" height="256" loading="lazy"></li>',
).join('');
