import { Router } from 'express';
import { duckChangesSchema, duckIdSchema, listQuerySchema, newDuckSchema } from './duckSchemas.ts';
import type { DuckService } from './duckService.ts';

export function duckRoutes(service: DuckService): Router {
  const router = Router();

  router.get('/', async (req, res) => {
    const { order } = listQuerySchema.parse(req.query);
    res.json(await service.list(order));
  });

  router.post('/', async (req, res) => {
    const result = await service.add(newDuckSchema.parse(req.body));
    res.status(result.merged ? 200 : 201).json(result);
  });

  router.patch('/:id', async (req, res) => {
    const { id } = duckIdSchema.parse(req.params);
    res.json(await service.edit(id, duckChangesSchema.parse(req.body)));
  });

  router.delete('/:id', async (req, res) => {
    const { id } = duckIdSchema.parse(req.params);
    await service.delete(id);
    res.status(204).end();
  });

  return router;
}
