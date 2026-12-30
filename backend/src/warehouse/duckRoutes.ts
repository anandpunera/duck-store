import { Router } from 'express';
import { newDuckSchema } from './duckSchemas.ts';
import type { DuckService } from './duckService.ts';

export function duckRoutes(service: DuckService): Router {
  const router = Router();

  router.post('/', async (req, res) => {
    const result = await service.add(newDuckSchema.parse(req.body));
    res.status(result.merged ? 200 : 201).json(result);
  });

  return router;
}
