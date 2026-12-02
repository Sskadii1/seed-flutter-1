export type WonderCommunicativeKind = 'greeting' | 'farewell' | 'gratitude' | 'apology' |
  'short-answer' | 'interjection' | 'imperative' | 'ellipsis';

const EXPRESSIONS: Array<[RegExp, 'en' | 'ko', WonderCommunicativeKind, string]> = [
  [/^(?:hi(?: there)?|hello(?: there)?|hey|good morning|good afternoon|good evening)$/i, 'en', 'greeting',
    'Đây là lời chào hoàn chỉnh trong hội thoại. “Hi” thường dùng trong tình huống thân mật.'],
  [/^(?:bye|goodbye|see you(?: later)?)$/i, 'en', 'farewell', 'Đây là lời chào tạm biệt.'],
  [/^(?:thank you(?: very much)?|thanks)$/i, 'en', 'gratitude', 'Đây là cách bày tỏ lời cảm ơn.'],
  [/^(?:sorry|so sorry|my apologies)$/i, 'en', 'apology', 'Đây là lời xin lỗi.'],
  [/^(?:yes|no|sure|okay|ok)$/i, 'en', 'short-answer', 'Câu trả lời ngắn này có thể đứng riêng khi người nghe đã biết câu hỏi.'],
  [/^(?:wow|ouch|oh)$/i, 'en', 'interjection', 'Đây là thán từ, thường được dùng độc lập để biểu đạt phản ứng.'],
  [/^(?:please )?(?:come in|sit down|wait here|look out|take care)(?: please)?$/i, 'en', 'imperative',
    'Đây là câu mệnh lệnh hoặc lời mời. Chủ ngữ “you” thường được hiểu ngầm.'],
  [/^(?:me too|not yet|of course|no problem)$/i, 'en', 'ellipsis', 'Đây là một cách đáp ngắn tự nhiên khi ngữ cảnh đã rõ.'],
  [/^(?:안녕하세요|안녕하십니까|안녕)$/, 'ko', 'greeting', 'Lời chào hoàn chỉnh. 안녕하세요 dùng lịch sự, còn 안녕 thường dùng với người thân hoặc bạn bè.'],
  [/^(?:잘 가요|잘 가|안녕히 가세요|안녕히 계세요)$/, 'ko', 'farewell', 'Đây là lời chào tạm biệt. 잘 가요 nói với người đang rời đi.'],
  [/^(?:감사합니다|고맙습니다|고마워요|고마워)$/, 'ko', 'gratitude', 'Đây là lời cảm ơn. 감사합니다 là cách nói lịch sự, trang trọng.'],
  [/^(?:죄송합니다|미안해요|미안해)$/, 'ko', 'apology', 'Đây là lời xin lỗi. 죄송합니다 là cách nói trang trọng.'],
  [/^(?:네|예|아니요|응|아니)$/, 'ko', 'short-answer', 'Đây là câu trả lời ngắn. Sắc thái lịch sự phụ thuộc vào từ bạn dùng.'],
  [/^(?:들어오세요|앉으세요|기다리세요)$/, 'ko', 'imperative', 'Đây là lời mời hoặc lời yêu cầu lịch sự.'],
  [/^(?:와|아이고)$/, 'ko', 'interjection', 'Đây có thể là một thán từ khi dùng như lời đáp.'],
];

export function classifyWonderCommunicativeUnit(text: string) {
  const expression = text.normalize('NFC').trim().replace(/[.!?…]+$/, '').replace(/\s+/g, ' ');
  for (const [pattern, language, kind, explanation] of EXPRESSIONS) {
    if (pattern.test(expression)) return { language, kind, explanation };
  }
  return undefined;
}
