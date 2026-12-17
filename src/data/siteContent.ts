export interface SiteFactItem {
  metric: string;
  label: string;
}

export interface SiteCraftStep {
  number: string;
  title: string;
  description: string;
}

export interface SiteContent {
  brandName: string;
  brandSubtitle: string;
  navCollection: string;
  navCraft: string;
  navMaterials: string;
  navCustomOrder: string;
  cartButtonLabel: string;

  heroEyebrow: string;
  heroTitle: string;
  heroSubtitle: string;
  heroPrimaryCta: string;
  heroSecondaryCta: string;
  heroImage: string;

  facts: SiteFactItem[];

  collectionEyebrow: string;
  collectionTitle: string;
  bespokeCardEyebrow: string;
  bespokeCardBadge: string;
  bespokeCardTitle: string;
  bespokeCardDescription: string;
  bespokeCardFootnote: string;
  bespokeCardCta: string;

  craftEyebrow: string;
  craftTitle: string;
  craftSubtitle: string;
  craftSteps: SiteCraftStep[];

  testimonialQuote: string;
  testimonialAuthor: string;
  testimonialRole: string;
  testimonialPiece: string;

  materialsEyebrow: string;
  materialsTitle: string;

  customEyebrow: string;
  customTitle: string;
  customSubtitle: string;
  customEstimateNote: string;
  customSubmitLabel: string;

  freeDeliveryThreshold: number;
  deliveryFee: number;
  warrantyNote: string;

  footerAddress: string;
  footerTrackLabel: string;
  footerAdminLabel: string;
}

export const DEFAULT_SITE_CONTENT: SiteContent = {
  brandName: 'Явір',
  brandSubtitle: 'Авторська столярна майстерня · Львів',
  navCollection: 'Колекція',
  navCraft: 'Майстерня',
  navMaterials: 'Породи дерева',
  navCustomOrder: 'Під замовлення',
  cartButtonLabel: 'Кошик',

  heroEyebrow: 'Авторська столярна майстерня · Львів',
  heroTitle: 'Меблі з цільного дерева, створені руками для тихих інтерʼєрів',
  heroSubtitle:
    'Обідні столи, лави, крісла та комоди з добірного карпатського дуба, горіха й ясена. Кожне зʼєднання підганяється вручну без прихованої фурнітури.',
  heroPrimaryCta: 'Переглянути колекцію',
  heroSecondaryCta: 'Замовити за розмірами',
  heroImage: '/src/assets/images/hero_oak_dining_interior_1797459779337.jpg',

  facts: [
    { metric: '100% масив', label: 'Цільна дошка дуба, горіха, ясена без ДСП і шпону' },
    { metric: '4–6 тижнів', label: 'Середній термін виготовлення під замовлення' },
    { metric: '15 років', label: 'Офіційна гарантія на столярні зʼєднання' },
    { metric: 'Доставка', label: 'Адресне перевезення та монтаж по всій Україні' },
  ],

  collectionEyebrow: 'Колекція майстерні',
  collectionTitle: 'Готові вироби та моделі під замовлення',
  bespokeCardEyebrow: 'Індивідуальний проєкт',
  bespokeCardBadge: 'Під замовлення · 4–6 тижнів',
  bespokeCardTitle: 'Виріб за вашими розмірами',
  bespokeCardDescription:
    'Адаптуємо довжину, висоту та породу дерева під планування вашої оселі або закладу.',
  bespokeCardFootnote: 'Розрахунок за 1 день',
  bespokeCardCta: 'Замовити прорахунок',

  craftEyebrow: 'Майстерня у Львові · З 2018 року',
  craftTitle: 'Меблі, що передаються далі, а не замінюються щопʼять років',
  craftSubtitle:
    'Кожен виріб проходить цикл від чорнового розкрою до фінішного полірування в одній майстерні під контролем майстра, який ставить своє клеймо на внутрішній царзі.',
  craftSteps: [
    {
      number: '01.',
      title: 'Камерна сушка та відбір дошки',
      description:
        'Працюємо лише з цільною дошкою вологості 8–10%. Кожну ламель підбираємо вручну за напрямком волокон і відтінком, щоб стільниця жила як єдиний масив.',
    },
    {
      number: '02.',
      title: 'Традиційні столярні замки',
      description:
        'Збираємо каркаси на наскрізний шип-паз, дубові шканти та відкритий «ластівчин хвіст». Жодних металевих кутників, що розхитуються з роками.',
    },
    {
      number: '03.',
      title: 'Тришарове покриття олією-воском',
      description:
        'Замість синтетичного лаку, який створює холодну плівку, натираємо дерево натуральною олією з бджолиним воском. Поверхня залишається теплою і легко реставрується вдома.',
    },
  ],

  testimonialQuote:
    'Замовляли обідній стіл 220 см у горісі для сімейної їдальні у Львові. За півтора року щоденного користування — жодної тріщини чи люфту, поверхня пахне натуральним воском і виглядає краще, ніж у день доставки.',
  testimonialAuthor: 'Олена та Максим Ковальчуки',
  testimonialRole: 'Власники квартири у ЖК «Авалон», м. Львів',
  testimonialPiece: 'Стіл «Карпати» · Горіх, індивідуальна довжина 220 см',

  materialsEyebrow: 'Матеріали',
  materialsTitle: 'Породи дерева та їхній характер',

  customEyebrow: 'Індивідуальне виготовлення',
  customTitle: 'Виготовимо меблі під точні розміри вашої кімнати',
  customSubtitle:
    'Оберіть тип виробу, породу дерева та приблизні габарити — ми підготуємо робоче креслення, надішлемо фото живих дошок на вибір і зафіксуємо точний термін.',
  customEstimateNote: 'Термін 4–5 тижнів',
  customSubmitLabel: 'Надіслати запит на прорахунок',

  freeDeliveryThreshold: 35000,
  deliveryFee: 1400,
  warrantyNote: 'Гарантія на конструкцію 15 років',

  footerAddress: 'м. Львів, вул. Промислова, 52 · Пн–Сб 10:00–19:00 · hello@yavir-wood.ua',
  footerTrackLabel: 'Відстежити замовлення',
  footerAdminLabel: 'Адмін-панель',
};
