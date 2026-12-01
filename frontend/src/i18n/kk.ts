// Kazakh is the default interface language.
export const kk = {
  'app.name': 'Tabyl',
  'app.tagline': 'Жоғалған және табылған заттар',
  'a11y.skipToContent': 'Негізгі мазмұнға өту',
  'nav.label': 'Негізгі мәзір',
  'nav.menu': 'Мәзір',
  'nav.catalog': 'Хабарландырулар',
  'nav.newListing': 'Хабарландыру беру',
  'nav.myListings': 'Менің хабарландыруларым',
  'nav.login': 'Кіру',
  'nav.register': 'Тіркелу',
  'lang.label': 'Интерфейс тілі',
  'footer.note': 'Tabyl — оқу жобасы, MVP v0.1',
  'page.inProgress': 'Бұл бет әзірленуде.',
  'catalog.title': 'Жоғалған және табылған заттар',
  'catalog.lead':
    'Жоғалған затыңызды іздеңіз немесе тапқан затыңыз туралы хабарлаңыз.',
  'details.title': 'Хабарландыру',
  'login.title': 'Кіру',
  'register.title': 'Тіркелу',
  'newListing.title': 'Жаңа хабарландыру',
  'myListings.title': 'Менің хабарландыруларым',
  'notFound.title': 'Бет табылмады',
  'notFound.lead': 'Сілтеме қате немесе бет жойылған.',
  'notFound.back': 'Хабарландыруларға оралу',
} as const

export type MessageKey = keyof typeof kk
export type Messages = Record<MessageKey, string>
