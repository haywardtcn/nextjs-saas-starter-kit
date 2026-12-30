-- A one-time purchase whose payment the customer is disputing with their bank.
--
-- Additive, and it runs by itself: a new value on an existing enum, no row
-- touched. The webhook writes it on charge.dispute.created and takes it back
-- when the dispute is won.

-- AlterEnum
ALTER TYPE "PurchaseStatus" ADD VALUE 'DISPUTED';
