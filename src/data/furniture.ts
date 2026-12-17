export type CategoryId = 'all' | 'tables' | 'seating' | 'storage';

export interface WoodFinishOption {
  id: string;
  name: string;
  swatchHex: string;
  priceDelta: number;
  leadTime: string;
}

export interface FurnitureProduct {
  id: string;
  name: string;
  category: Exclude<CategoryId, 'all'>;
  categoryLabel: string;
  basePrice: number;
  dimensions: string;
  defaultWood: string;
  joinery: string;
  finishType: string;
  inStock: boolean;
  leadTime: string;
  shortNote: string;
  description: string;
  image: string;
  finishes: WoodFinishOption[];
}

export interface CartItem {
  product: FurnitureProduct;
  finish: WoodFinishOption;
  quantity: number;
}

export interface WoodSpeciesInfo {
  id: string;
  name: string;
  origin: string;
  hardness: string;
  toneHex: string;
  grainHex: string;
  character: string;
  bestFor: string;
  careTip: string;
}

export const HERO_IMAGE = '/src/assets/images/hero_oak_dining_interior_1797459779337.jpg';

export const CATEGORY_TABS: { id: CategoryId; label: string }[] = [
  { id: 'all', label: 'Усі вироби' },
  { id: 'tables', label: 'Столи та тумби' },
  { id: 'seating', label: 'Крісла та лави' },
  { id: 'storage', label: 'Комоди' },
];

export const FREE_DELIVERY_THRESHOLD = 35000;

export const PRODUCTS: FurnitureProduct[] = [
  {
    id: 'karpaty-walnut-table',
    name: 'Обідній стіл «Карпати»',
    category: 'tables',
    categoryLabel: 'Столи',
    basePrice: 44800,
    dimensions: '200 × 95 × 75 см',
    defaultWood: 'Американський горіх',
    joinery: 'Наскрізний шип-паз на дубових шкантах',
    finishType: 'Матова олія-віск Osmo (3 шари)',
    inStock: true,
    leadTime: 'В наявності · відправка за 3 дні',
    shortNote: 'Цільноламельна стільниця 40 мм зі скошеною фаскою',
    description:
      'Флагманський обідній стіл на 6–8 персон, зібраний без металевих кутників і прихованих стяжок. Поздовжні царги зʼєднані з конусними ніжками традиційним замком шип-паз, що дозволяє дереву природно реагувати на сезонні зміни вологості.',
    image: '/src/assets/images/product_walnut_dining_table_1797459779506.jpg',
    finishes: [
      {
        id: 'walnut-natural',
        name: 'Горіх натуральний',
        swatchHex: '#5A3E2B',
        priceDelta: 0,
        leadTime: 'В наявності · 3 дні',
      },
      {
        id: 'oak-warm',
        name: 'Дуб карпатський',
        swatchHex: '#B68D5E',
        priceDelta: -4200,
        leadTime: 'Під замовлення · 3–4 тижні',
      },
      {
        id: 'oak-smoked',
        name: 'Морений дуб',
        swatchHex: '#3F342C',
        priceDelta: -1800,
        leadTime: 'Під замовлення · 4 тижні',
      },
    ],
  },
  {
    id: 'polonyna-lounge-chair',
    name: 'Лаунж-крісло «Полонина»',
    category: 'seating',
    categoryLabel: 'Крісла',
    basePrice: 21500,
    dimensions: '72 × 78 × 76 см',
    defaultWood: 'Масив ясена',
    joinery: 'Гнутоклеєні підлокітники · клиновий шип',
    finishType: 'Лляна олія та бджолиний віск',
    inStock: true,
    leadTime: 'В наявності · відправка за 2 дні',
    shortNote: 'Скульптурна рама та подушки з нефарбованого бельгійського льону',
    description:
      'Низьке крісло для вітальні або кабінету з плавними переходами підлокітників, оброблених вручну рашпілем і циклями. Анатомічний кут спинки 104° забезпечує розслаблену посадку без зайвого обʼєму.',
    image: '/src/assets/images/product_ash_lounge_chair_1797459779827.jpg',
    finishes: [
      {
        id: 'ash-oat',
        name: 'Ясен світлий · Льон',
        swatchHex: '#CBB492',
        priceDelta: 0,
        leadTime: 'В наявності · 2 дні',
      },
      {
        id: 'oak-graphite',
        name: 'Дуб медовий · Вовна графіт',
        swatchHex: '#9E7850',
        priceDelta: 1900,
        leadTime: 'Під замовлення · 2–3 тижні',
      },
      {
        id: 'walnut-sand',
        name: 'Горіх · Букле пісочне',
        swatchHex: '#5A3E2B',
        priceDelta: 4500,
        leadTime: 'Під замовлення · 3 тижні',
      },
    ],
  },
  {
    id: 'tysa-tambour-credenza',
    name: 'Комод «Тиса» з рейками',
    category: 'storage',
    categoryLabel: 'Комоди',
    basePrice: 52400,
    dimensions: '180 × 45 × 78 см',
    defaultWood: 'Європейський дуб',
    joinery: 'Гнуті жалюзійні дверцята на фетрових пазах',
    finishType: 'Твердий віск-масло з UV-фільтром',
    inStock: false,
    leadTime: 'Під замовлення · 4–5 тижнів',
    shortNote: 'Розсувні рейкові фасади та фурнітура з матованої латуні',
    description:
      'Комод із плавно заокругленими бічними радіусами та розсувними дверцятами-жалюзі, які ховаються всередину корпусу і не забирають простору перед меблями. Усередині — дві регульовані полиці та кабель-канал.',
    image: '/src/assets/images/product_oak_credenza_1797459780107.jpg',
    finishes: [
      {
        id: 'oak-natural',
        name: 'Дуб натуральний',
        swatchHex: '#B68D5E',
        priceDelta: 0,
        leadTime: 'Під замовлення · 4–5 тижнів',
      },
      {
        id: 'oak-bleached',
        name: 'Вибілений дуб',
        swatchHex: '#D5C3AA',
        priceDelta: 1200,
        leadTime: 'Під замовлення · 4–5 тижнів',
      },
      {
        id: 'walnut-dark',
        name: 'Горіх темний',
        swatchHex: '#5A3E2B',
        priceDelta: 7800,
        leadTime: 'Під замовлення · 5 тижнів',
      },
    ],
  },
  {
    id: 'cheremosh-dovetail-bench',
    name: 'Лава «Черемош»',
    category: 'seating',
    categoryLabel: 'Лави',
    basePrice: 18900,
    dimensions: '140 × 38 × 45 см',
    defaultWood: 'Морений дуб',
    joinery: 'Відкритий «ластівчин хвіст»',
    finishType: 'Морилка на водній основі + матовий віск',
    inStock: true,
    leadTime: 'В наявності · відправка за 2 дні',
    shortNote: 'Відкрите кутове зʼєднання «ластівчин хвіст» з товстої дошки 45 мм',
    description:
      'Архітектурна лава для передпокою, спальні або обідньої групи. Кожен зубець зʼєднання «ластівчин хвіст» розмічається і підганяється вручну японською пилкою та стамескою для бездоганної геометрії.',
    image: '/src/assets/images/product_smoked_oak_bench_1797459781642.jpg',
    finishes: [
      {
        id: 'smoked-oak',
        name: 'Морений дуб',
        swatchHex: '#3F342C',
        priceDelta: 0,
        leadTime: 'В наявності · 2 дні',
      },
      {
        id: 'natural-oak',
        name: 'Дуб натуральний',
        swatchHex: '#B68D5E',
        priceDelta: -800,
        leadTime: 'Під замовлення · 2 тижні',
      },
      {
        id: 'thermo-ash',
        name: 'Термоясен',
        swatchHex: '#6E503B',
        priceDelta: 900,
        leadTime: 'Під замовлення · 2–3 тижні',
      },
    ],
  },
  {
    id: 'vyshnia-nightstand',
    name: 'Приліжкова тумба «Вишня»',
    category: 'tables',
    categoryLabel: 'Тумби',
    basePrice: 14600,
    dimensions: '50 × 40 × 52 см',
    defaultWood: 'Масив черешні',
    joinery: 'Мікрошип + плавні радіусні кути',
    finishType: 'Гіпоалергенна олія для спалень',
    inStock: true,
    leadTime: 'В наявності · відправка за 2 дні',
    shortNote: 'Шухляда без виступаючих ручок на прихованих дотягувачах Blum',
    description:
      'Компактна тумба з теплої європейської черешні, яка з роками набуває глибокого коньячного відтінку. Фрезерована виїмка замість ручки та плавно заокруглений короб роблять її безпечною та приємною на дотик.',
    image: '/src/assets/images/product_bedside_nightstand_1797459781189.jpg',
    finishes: [
      {
        id: 'cherry-warm',
        name: 'Черешня натуральна',
        swatchHex: '#9E5D3B',
        priceDelta: 0,
        leadTime: 'В наявності · 2 дні',
      },
      {
        id: 'oak-light',
        name: 'Дуб натуральний',
        swatchHex: '#B68D5E',
        priceDelta: -500,
        leadTime: 'Під замовлення · 2 тижні',
      },
      {
        id: 'walnut-rich',
        name: 'Американський горіх',
        swatchHex: '#5A3E2B',
        priceDelta: 2200,
        leadTime: 'Під замовлення · 3 тижні',
      },
    ],
  },
];

export const WOOD_SPECIES: WoodSpeciesInfo[] = [
  {
    id: 'oak',
    name: 'Карпатський дуб',
    origin: 'Івано-Франківська область · сушка 8–10%',
    hardness: '3.7 за Брінеллем (висока зносостійкість)',
    toneHex: '#B68D5E',
    grainHex: '#8C653D',
    character:
      'Виразна радіальна текстура з благородними серцевинними променями. Не боїться щоденних навантажень і тримає чітку геометрію.',
    bestFor: 'Обідні столи, комоди, лави для передпокою',
    careTip: 'Раз на 18 місяців оновлюйте робочу поверхню тонким шаром олії-воску без шліфування.',
  },
  {
    id: 'walnut',
    name: 'Американський горіх',
    origin: 'Добірний масив екстра-класу',
    hardness: '3.4 за Брінеллем (щільний та вʼязкий)',
    toneHex: '#5A3E2B',
    grainHex: '#3B271A',
    character:
      'Глибокий шоколадно-каштановий відтінок з контрастними хвилястими волокнами. Дерево не потребує тонування — олія лише підкреслює природний блиск.',
    bestFor: 'Акцентні обідні столи, кабінетні меблі, консолі',
    careTip: 'Уникайте тривалого прямого сонця біля панорамних вікон, протирайте сухою бавовняною серветкою.',
  },
  {
    id: 'ash',
    name: 'Ясен світлий',
    origin: 'Карпатський масив · радіальний розпил',
    hardness: '4.0 за Брінеллем (гнучкий і міцний)',
    toneHex: '#CBB492',
    grainHex: '#9D825D',
    character:
      'Світла кремово-золотиста порода з контрастним малюнком річних кілець. Завдяки високій пружності ідеально працює у вигнутих конструкціях.',
    bestFor: 'Крісла, стільці, тонкостінні каркаси та підлокітники',
    careTip: 'Витирайте вологу одразу після контакту, використовуйте підставки під гарячий посуд.',
  },
  {
    id: 'cherry',
    name: 'Європейська черешня',
    origin: 'Закарпаття · витримка 14 місяців',
    hardness: '3.1 за Брінеллем (шовковиста поверхня)',
    toneHex: '#9E5D3B',
    grainHex: '#733D22',
    character:
      'Спокійний дрібноволокнистий малюнок із теплим мідно-бурштиновим підтоном. Поверхня стає гладкою, мов камінь, після ручного циклювання.',
    bestFor: 'Приліжкові тумби, комоди для спальні, бюро',
    careTip: 'Природне потемніння на пів тону впродовж першого року є нормою та ознакою натурального масиву.',
  },
];

export const CLIENT_TESTIMONIAL = {
  quote:
    'Замовляли обідній стіл 220 см у горісі для сімейної їдальні у Львові. За півтора року щоденного користування — жодної тріщини чи люфту, поверхня пахне натуральним воском і виглядає краще, ніж у день доставки.',
  author: 'Олена та Максим Ковальчуки',
  role: 'Власники квартири у ЖК «Авалон», м. Львів',
  piece: 'Стіл «Карпати» · Горіх, індивідуальна довжина 220 см',
};

export function formatUAH(amount: number): string {
  return `${amount.toLocaleString('uk-UA')} ₴`;
}
