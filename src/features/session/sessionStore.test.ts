import { guestHomeHref } from './guestHome';
import { useGuestSession, useOwnerSession } from './sessionStore';

const visit = { token: 'gst_a', slug: 'mamas-kitchen', tableCode: '12' };

beforeEach(() => {
  useGuestSession.setState({ token: null, slug: null, tableCode: null, orderId: null });
  useOwnerSession.getState().clearOwner();
});

describe('the online-ordering link never continues a table visit', () => {
  test('opening /slug after a table scan ends the table visit for that venue', () => {
    useGuestSession.getState().saveGuest({ ...visit, orderId: 'ord_table' });
    useGuestSession.getState().startOnlineVisit('mamas-kitchen');
    expect(useGuestSession.getState()).toMatchObject({
      token: null,
      tableCode: null,
      orderId: null,
    });
  });
  test('a link customer coming back keeps their own online order', () => {
    useGuestSession
      .getState()
      .saveGuest({ token: 'gst_link', slug: 'bean-there', tableCode: null, orderId: 'ord_link' });
    useGuestSession.getState().startOnlineVisit('bean-there');
    expect(useGuestSession.getState()).toMatchObject({ token: 'gst_link', orderId: 'ord_link' });
  });
});

describe('guestHomeHref', () => {
  test('a table guest goes back to their table home; a link customer to the online menu', () => {
    expect(guestHomeHref('mamas-kitchen', '12')).toBe('/mamas-kitchen/t/12');
    expect(guestHomeHref('bean-there', null)).toBe('/bean-there');
  });
});

describe('owner postLoginHref', () => {
  test('keeps a transient post-login destination until cleared so onboarding lands on Setup', () => {
    useOwnerSession.getState().saveOwner({
      accessToken: 'tok_new',
      venueId: 'ven_1',
      role: 'owner',
      firstName: 'Ama',
      postLoginHref: '/owner/setup',
    });
    expect(useOwnerSession.getState().postLoginHref).toBe('/owner/setup');
    useOwnerSession.getState().clearPostLoginHref();
    expect(useOwnerSession.getState().postLoginHref).toBeNull();
  });

  test('clearOwner resets postLoginHref along with the session', () => {
    useOwnerSession.getState().saveOwner({
      accessToken: 'tok_new',
      venueId: 'ven_1',
      role: 'owner',
      firstName: 'Ama',
      postLoginHref: '/owner/setup',
    });
    useOwnerSession.getState().clearOwner();
    expect(useOwnerSession.getState().postLoginHref).toBeNull();
  });
});
