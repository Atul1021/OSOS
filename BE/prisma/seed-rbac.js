import 'dotenv/config';
import { RFP_PERMISSIONS, RFP_ROLES } from '../src/config/rbacCatalog.js';
import { prisma } from '../src/lib/prisma.js';
const DEFAULT_ORG_CODE = 'SIOS-ODISHA';
export async function seedRbac() {
    const org = await prisma.organization.upsert({
        where: { code: DEFAULT_ORG_CODE },
        update: { name: 'Directorate of SIOS, Odisha', stateCode: 'OD' },
        create: {
            id: 'sios-odisha-default-org',
            code: DEFAULT_ORG_CODE,
            name: 'Directorate of SIOS, Odisha',
            orgType: 'STATE_DEPT',
            stateCode: 'OD',
        },
    });
    const permissionIds = new Map();
    for (const perm of RFP_PERMISSIONS) {
        const saved = await prisma.permission.upsert({
            where: { code: perm.code },
            update: { module: perm.module, action: perm.action, description: perm.description },
            create: {
                module: perm.module,
                action: perm.action,
                code: perm.code,
                description: perm.description,
            },
        });
        permissionIds.set(perm.code, saved.id);
    }
    for (const roleDef of RFP_ROLES) {
        const role = await prisma.role.upsert({
            where: { code: roleDef.code },
            update: {
                name: roleDef.name,
                category: roleDef.category,
                description: roleDef.description,
                isSystem: true,
                organizationId: org.id,
            },
            create: {
                code: roleDef.code,
                name: roleDef.name,
                category: roleDef.category,
                description: roleDef.description,
                isSystem: true,
                organizationId: org.id,
            },
        });
        const targetPermIds = roleDef.permissions
            .map((code) => permissionIds.get(code))
            .filter((id) => Boolean(id));
        await prisma.rolePermission.deleteMany({
            where: { roleId: role.id, permissionId: { notIn: targetPermIds } },
        });
        for (const permissionId of targetPermIds) {
            await prisma.rolePermission.upsert({
                where: { roleId_permissionId: { roleId: role.id, permissionId } },
                update: {},
                create: { roleId: role.id, permissionId },
            });
        }
    }
    return { organizationId: org.id, rolesCount: RFP_ROLES.length, permissionsCount: RFP_PERMISSIONS.length };
}
if (import.meta.url === `file://${process.argv[1]}`) {
    seedRbac()
        .then((summary) => {
        console.log('SIOS RBAC seeded:', summary);
    })
        .finally(async () => {
        await prisma.$disconnect();
    });
}
//# sourceMappingURL=seed-rbac.js.map