-- Unité de vente « lot » (plusieurs pièces vendues ensemble, ex. citrons par 3).
-- Affichée « par lot de 3 » sur le site, prix « /lot ».

ALTER TABLE public.product_variants DROP CONSTRAINT IF EXISTS product_variants_unite_valide;
ALTER TABLE public.product_variants ADD CONSTRAINT product_variants_unite_valide
  CHECK (unite IS NULL OR unite IN ('kg', 'g', 'pièce', 'botte', 'barquette', 'sachet', 'filet', 'lot'));

-- Produits vendus par plusieurs pièces (« x3 », « x5 ») : passage en lot avec le nombre de pièces
UPDATE public.products AS p
   SET unite = 'lot', contenance = v.n, contenance_unite = 'pièces'
  FROM (VALUES
    ('5bf3d687-cc3c-466c-8706-83cc9ed52231'::uuid, 3),  -- Citron bio x3
    ('ca7075fd-7230-4d70-aa08-656cc539d439'::uuid, 3),  -- Citron vert x3
    ('9b079443-7e80-42cc-8af4-1448cbff2cc5'::uuid, 3),  -- Citrons x3
    ('3351bb60-97e8-4566-80be-10446261c8af'::uuid, 3),  -- Fruits de la passion x3
    ('4367d82c-c78f-49f7-8b7c-e8ec73155efb'::uuid, 5),  -- Kiwi vert x5
    ('49dd293e-5461-490b-bdff-fc635ab39527'::uuid, 3)   -- Mini concombre x3
  ) AS v(id, n)
 WHERE p.id = v.id AND p.unite = 'pièce';
