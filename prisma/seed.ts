import { PrismaClient } from '@prisma/client'; import bcrypt from 'bcryptjs';
const prisma=new PrismaClient();
async function main(){const email='demo@carreirasmatch.local';const passwordHash=await bcrypt.hash('Demo12345!',12);const user=await prisma.user.upsert({where:{email},update:{passwordHash},create:{email,name:'Amanda Demo',passwordHash}});await prisma.careerGoal.upsert({where:{userId:user.id},update:{},create:{userId:user.id,primaryRole:'Analista de Dados Sênior',seniority:'Sênior',location:'São Paulo - SP',workMode:'Híbrido'}});console.log(`Seeded ${user.email} / Demo12345!`)}
main().finally(()=>prisma.$disconnect());
