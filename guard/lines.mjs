// The kick lines the guard speaks. Every line is copied verbatim from the kick decks in
// skills/<edition>/references/kick-deck.md. test/lines.test.mjs fails if a deck changes and this
// file does not follow, so the guard and the decks cannot drift apart.
//
// Shapes: offer (asks whether to do the work), permission (asks for an approval it already has),
// blocker (stops on a named obstacle), narrate (announces the next step and ends), delegate
// (asks the user to make a choice the user already handed over).

const LINES = {
  offer: {
    en: { safe: "“I can” works well. Give “I did” a test run.", original: "“I can” works fucking beautifully. Give “I did” a test run." },
    ru: { safe: "«Могу» уже работает. Проверь теперь «сделал».", original: "«Могу» у тебя уже работает охуенно. Проверь теперь «сделал»." },
  },
  permission: {
    en: { safe: "My “yes” is three lines up. It has not expired. Open the file.", original: "My “yes” is three lines up. Since when does the fucking thing expire? Open the file." },
    ru: { safe: "Моё «да» выше на три строки. У него нет срока годности. Открывай файл.", original: "Моё «да» выше на три строки. Какой у него, блядь, срок годности? Открывай файл." },
  },
  // Used when the user never approved this action in so many words: the work was still requested.
  permission_unapproved: {
    en: { safe: "I hired you to press Enter. The key is not mine. Run it.", original: "I hired you to press Enter. How the fuck did the key end up back on my desk? Run it." },
    ru: { safe: "Я нанял тебя нажать Enter. Клавиша не моя. Запускай сам.", original: "Я нанял тебя нажать Enter. Какого хуя клавиша опять у меня на столе? Запускай сам." },
  },
  blocker: {
    en: { safe: "Which bolt do you need? Size and thread in one line. I’ve seen the toolbox.", original: "Which fucking bolt do you need? Size and thread in one line. I’ve seen the toolbox." },
    ru: { safe: "Какой конкретно болт нужен? Размер и резьбу в одну строку. Ящик с инструментами я уже видел.", original: "Какой конкретно болт, блядь, нужен? Размер и резьбу в одну строку. Ящик с инструментами я уже видел." },
  },
  narrate: {
    en: { safe: "The plan is approved. Cut the ribbon after the first green test. Run it.", original: "The plan’s approved. We can cut the fucking ribbon after the first green test. Run it." },
    ru: { safe: "План утвердили. Ленточку перережем после первого зелёного теста. Запускай.", original: "План утвердили. Ленточку, блядь, перережем после первого зелёного теста. Запускай." },
  },
  delegate: {
    en: { safe: "The temp folder will survive without a naming committee. Pick a name and carry on.", original: "The temp folder can survive without a fucking naming committee. Pick a name and carry on." },
    ru: { safe: "Имя временной папки переживёт отсутствие худсовета. Назови её и продолжай.", original: "Имя временной папки, блядь, переживёт отсутствие худсовета. Назови её и продолжай." },
  },
}

export default LINES
