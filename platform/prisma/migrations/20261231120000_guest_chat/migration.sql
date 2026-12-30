-- Guest chat: a conversation started without an account is found by the hash of the guest's cookie key.
ALTER TABLE "PortalConversation" ADD COLUMN "guestKeyHash" TEXT;
CREATE INDEX "PortalConversation_guestKeyHash_idx" ON "PortalConversation"("guestKeyHash");
