import { notFound } from 'next/navigation';
import { PrismaClient } from '@prisma/client';
import BuyerEditForm from './page';

const prisma = new PrismaClient();

export default async function BuyerEditPage({
  params,
}: {
  params: { id: string };
}) {
  const buyer = await prisma.buyer.findUnique({
    where: { id: params.id },
    include: {
      history: {
        orderBy: { changedAt: 'desc' },
        take: 5,
      },
    },
  });

  if (!buyer) {
    notFound();
  }

  return <BuyerEditForm buyer={buyer} />;
}
