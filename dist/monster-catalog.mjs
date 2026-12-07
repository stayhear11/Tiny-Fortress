import {MONSTER_STAGES,MONSTER_ELEMENTS,monsterArt} from './monster-roster.mjs?v=0.16.16';

const byId = id => document.getElementById(id);
const stages = byId('stages');
const entries = byId('entries');
const detail = byId('detail');
const roleNames = {normal: '일반', elite: '정예', boss: '보스'};
const sprite = (stage, slot) => './art/' + monsterArt(stage, slot) + '.webp';
const number = new Intl.NumberFormat('ko-KR');
let selectedStage = 0;

function showStage(index) {
  selectedStage = index;
  const {species, monsters} = MONSTER_STAGES[index];
  for (const [stageIndex, button] of [...stages.children].entries()) {
    button.setAttribute('aria-pressed', String(index === stageIndex));
  }
  byId('heading').textContent = (index + 1) + '스테이지 · ' + species;
  byId('count').textContent = monsters.length + '종';
  entries.innerHTML = monsters.map(({name, role}, slot) =>
    '<button class="monster-card" type="button" data-slot="' + slot + '" data-role="' + role + '">' +
      '<img src="' + sprite(index, slot) + '" alt="" decoding="async">' +
      '<strong>' + name + '</strong><span>' + roleNames[role] + '</span></button>'
  ).join('');
}

function showMonster(slot) {
  const {name, role, hp, armor, gold, gateDamage, elementalResistancePct} =
    MONSTER_STAGES[selectedStage].monsters[slot];
  byId('monsterArt').src = sprite(selectedStage, slot);
  byId('monsterName').textContent = name;
  byId('monsterRole').textContent = (selectedStage + 1) + '스테이지 · ' + roleNames[role];
  const stats = [
    ['체력 (HP)', number.format(hp)], ['방어력', number.format(armor)],
    ['처치 골드', number.format(gold)], ['성문 피해', number.format(gateDamage)],
    ...Object.entries(elementalResistancePct).map(([element, percent]) =>
      [MONSTER_ELEMENTS[element] + ' 저항', percent + '%']),
  ];
  byId('monsterStats').innerHTML = stats.map(([label, value]) =>
    '<div><dt>' + label + '</dt><dd>' + value + '</dd></div>'
  ).join('');
  detail.showModal();
}

stages.innerHTML = MONSTER_STAGES.map(({species}, index) =>
  '<button type="button" data-stage="' + index + '" aria-label="' + (index + 1) +
    '스테이지 ' + species + '">' + (index + 1) + ' · ' + species + '</button>'
).join('');
stages.addEventListener('click', event => {
  const button = event.target.closest('button[data-stage]');
  if (button) showStage(Number(button.dataset.stage));
});
entries.addEventListener('click', event => {
  const button = event.target.closest('button[data-slot]');
  if (button) showMonster(Number(button.dataset.slot));
});
showStage(0);
