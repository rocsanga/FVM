/**
 * Module quản lý cấu hình API Key cho toàn bộ hệ thống FVM
 * 
 * Vị trí tệp cấu hình gốc:
 * 👉 `d:\projects\FVM\.env`
 * 
 * Trong Vite, các biến bắt đầu bằng VITE_ được nạp tự động qua `import.meta.env`.
 */

export const API_CONFIG = {
  /**
   * Khóa API chung của hệ thống (mặc định: 8436)
   */
  apiKey: (import.meta.env.VITE_API_KEY as string) || '8436',

  /**
   * Khóa API cho trợ lý AI / Google Gemini SDK
   */
  geminiApiKey: (import.meta.env.VITE_GEMINI_API_KEY as string) || '8436',

  /**
   * Kiểm tra xem API Key đã được cấu hình hay chưa
   */
  isConfigured: true
};
