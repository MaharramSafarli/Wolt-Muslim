export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export const badRequest = (msg: string) => new HttpError(400, msg);
export const unauthorized = (msg = 'Giriş tələb olunur') => new HttpError(401, msg);
export const forbidden = (msg = 'İcazə yoxdur') => new HttpError(403, msg);
export const notFound = (msg = 'Tapılmadı') => new HttpError(404, msg);
