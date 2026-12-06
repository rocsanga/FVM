/**
 * Module quản lý cấu hình API Key cho toàn bộ hệ thống FVM
 * 
 * Vị trí tệp cấu hình gốc:
 * 👉 `d:\projects\FVM\.env`
 * 
 * Trong Vite, các biến bắt đầu bằng VITE_ được nạp tự động qua `import.meta.env`.
 */

const apiKey = ((import.meta.env.VITE_API_KEY as string | undefined) || '').trim();
const geminiApiKey = ((import.meta.env.VITE_GEMINI_API_KEY as string | undefined) || '').trim();

export const API_CONFIG = {
  /**
   * Khóa API chung của hệ thống (đọc từ biến môi trường VITE_API_KEY)
   */
  apiKey,

  /**
   * Khóa API cho trợ lý AI / Google Gemini SDK (đọc từ VITE_GEMINI_API_KEY)
   */
  geminiApiKey,

  /**
   * Chỉ đánh dấu đã cấu hình khi có biến môi trường hợp lệ (không hardcode fallback)
   */
  isConfigured: Boolean(apiKey || geminiApiKey),
};
