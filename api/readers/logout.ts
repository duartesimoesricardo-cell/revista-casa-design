import { handleLogoutReader, type ApiRequest, type ApiResponse } from '../../server/readersService.ts';

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  await handleLogoutReader(req, res);
}
