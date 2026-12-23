import { handleIdentifyReader, type ApiRequest, type ApiResponse } from '../../server/readersService.ts';

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  await handleIdentifyReader(req, res);
}
