// Without JavaScript the house is simply shown finished.
const house = document.getElementById('house');
const items = [...document.querySelectorAll('.stages li')];
const show = li => {
  house.dataset.stage = li.dataset.n;
  items.forEach(i => i.classList.toggle('on', i === li));
};
// The active stage is the last one whose top has passed the reading line.
const onScroll = () => {
  const line = innerHeight * (innerWidth <= 860 ? 0.75 : 0.55);
  show(items.filter(li => li.getBoundingClientRect().top < line).pop() || items[0]);
};
addEventListener('scroll', onScroll, { passive: true });
addEventListener('resize', onScroll);
items.forEach(li => li.querySelector('button').addEventListener('click', () =>
  li.scrollIntoView({ block: innerWidth <= 860 ? 'center' : 'start' })));
onScroll();
