import type { Draft, Scene, Motif } from './story';

function part(
  motif: Motif,
  seconds: number,
  heading: string,
  text: string,
  enTitle: string,
  enText: string
): Scene {
  return { motif, seconds, bg: { heading, text }, en: { heading: enTitle, text: enText } };
}
export const templates: Draft[] = [
  {
    title: 'Как да направите поръчка',
    layout: '16x9',
    theme: 'iris',
    scenes: [
      part(
        'bag',
        5,
        'Изберете продукт',
        'Разгледайте каталога и открийте своя фаворит.',
        'Pick a product',
        'Browse the catalogue and find your favourite.'
      ),
      part(
        'cart',
        5,
        'Добавете в количката',
        'Посочете количество и проверете крайната сума.',
        'Add to cart',
        'Select a quantity and check the total.'
      ),
      part(
        'box',
        6,
        'Изберете доставка',
        'Въведете адрес и удобен ден за получаване.',
        'Choose delivery',
        'Enter your address and preferred delivery date.'
      ),
      part(
        'done',
        4,
        'Потвърдете поръчката',
        'Проверете данните и изпратете поръчката.',
        'Confirm your order',
        'Review the details and submit your order.'
      ),
    ],
  },
  {
    title: 'Представяне на нова колекция',
    layout: '9x16',
    theme: 'peach',
    scenes: [
      part(
        'star',
        4,
        'Нова колекция',
        'Открийте новите цветове за сезона.',
        'New collection',
        'Explore the new colours of the season.'
      ),
      part(
        'bag',
        6,
        'Вашият стил',
        'Съчетайте любимите си модели.',
        'Your style',
        'Mix and match your favourite pieces.'
      ),
      part(
        'cart',
        5,
        'Вижте колекцията',
        'Разгледайте всички предложения в магазина.',
        'Shop the collection',
        'Discover the whole range in our shop.'
      ),
    ],
  },
  {
    title: 'Доставка до дома',
    layout: '16x9',
    theme: 'mint',
    scenes: [
      part(
        'box',
        5,
        'Очаквате пратка?',
        'Вижте статуса в своите поръчки.',
        'Expecting a parcel?',
        'Check the status in your orders.'
      ),
      part(
        'done',
        5,
        'Потвърдете адреса',
        'Проверете дали адресът за доставка е актуален.',
        'Check your address',
        'Make sure your delivery address is up to date.'
      ),
    ],
  },
];
