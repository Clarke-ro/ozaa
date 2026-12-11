import { createMockApi } from './mockClient';

/** One mock world where people can sign in one after another, like phones sharing a server. */
function mockWorld() {
  let access: string | null = null;
  const { api, auth } = createMockApi({
    now: () => Date.now(),
    tokens: { guest: () => null, access: () => access },
  });
  const signIn = async (phone: string) => {
    await auth.sendCode(phone);
    await auth.verifyCode('123456');
    access = await auth.getToken();
  };
  return { api, signIn };
}

test('someone who already has an account accepts an invite before it counts', async () => {
  const { api, signIn } = mockWorld();
  await signIn('+233240000004'); // Kojo, owner of Bean There
  const bean = await api.getVenue('bean-there');
  const invite = await api.ownerInviteStaff(bean.id, {
    phone: '+233240000002',
    firstName: 'Kwesi',
    role: 'waiter',
  });
  expect(invite).toMatchObject({ status: 'invited', firstName: 'Kwesi', hasPin: false });

  await signIn('+233240000002'); // Kwesi, a waiter at Mama's Kitchen
  const me = await api.getMe();
  expect(me.venues).toHaveLength(1);
  expect(me.pendingInvites).toEqual([
    { id: invite.id, venueId: bean.id, name: bean.name, role: 'waiter' },
  ]);
  const joined = await api.acceptMyInvite(invite.id);
  expect(joined.venues.map((v) => v.venueId)).toContain(bean.id);
  expect(joined.pendingInvites).toEqual([]);
  await expect(api.acceptMyInvite(invite.id)).rejects.toMatchObject({ status: 404 });
});

test('a declined invite goes from the owner list too', async () => {
  const { api, signIn } = mockWorld();
  await signIn('+233240000004');
  const bean = await api.getVenue('bean-there');
  const invite = await api.ownerInviteStaff(bean.id, {
    phone: '+233240000003',
    firstName: 'Yaw',
    role: 'kitchen',
  });
  await expect(api.ownerSignOutStaff(bean.id, invite.id)).rejects.toMatchObject({
    code: 'not_joined',
  });
  await signIn('+233240000003');
  await api.declineMyInvite(invite.id);
  expect((await api.getMe()).pendingInvites).toEqual([]);
  await signIn('+233240000004');
  const list = (await api.ownerListStaff(bean.id)).items;
  expect(list.some((m) => m.id === invite.id)).toBe(false);
});

test('my email only stays as it is: the demo sign-in checks no new email', async () => {
  const { api, signIn } = mockWorld();
  await signIn('+233240000001');
  await expect(api.updateMyProfile({ email: 'someone@example.com' })).rejects.toMatchObject({
    status: 422,
    code: 'email_not_verified',
  });
});
