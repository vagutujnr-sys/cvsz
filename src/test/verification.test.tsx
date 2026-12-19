import { describe, expect, it, vi, afterEach, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { QueryClient } from '@tanstack/react-query';
import { createRouter, createMemoryHistory, RouterProvider } from '@tanstack/react-router';
import { routeTree } from '@/routeTree.gen';
import { cvszConnectAppUrl, validateSurgeon } from '@/lib/council';

afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
beforeEach(() => {
  const values = new Map<string, string>();
  Object.defineProperty(window, 'localStorage', {
    configurable: true,
    value: {
      clear: () => values.clear(),
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
      removeItem: (key: string) => values.delete(key),
    },
  });
});

describe('Surgeon verification safeguards', () => {
  it('requires a name or registration number', () => {
    expect(validateSurgeon('   ')).toBe('Please enter a vet number, name, or mobile number.');
    expect(validateSurgeon('Test')).toBeNull();
    expect(validateSurgeon('Dr Test Surgeon')).toBeNull();
    expect(validateSurgeon('CVSZ/12345')).toBeNull();
  });

  it('reports only a current, paid register match', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://cvsz.supabase.co');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'public-anon-key');
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify([{
      id: 'member-1',
      full_name: 'Dr Test Surgeon',
      registration_number: 'CVSZ/12345',
      membership_status: 'active',
      subscription_status: 'paid',
      photo_path: null,
    }]), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const router = createRouter({ routeTree, history: createMemoryHistory({ initialEntries: ['/professions'] }), context: { queryClient: new QueryClient() } });
    await router.load();
    render(<RouterProvider router={router} />);
    expect(screen.getByRole('link', { name: 'CVSZ home' })).toHaveClass('header-crest-contained');
    expect(screen.getByRole('link', { name: 'Chat with the Council on WhatsApp' })).toHaveAttribute('href', 'https://wa.me/263772347291');
    fireEvent.click(screen.getByRole('button', { name: 'Login / Register' }));
    expect(screen.getByRole('link', { name: 'Create account or sign in' })).toHaveAttribute('href', cvszConnectAppUrl);
    expect(screen.getByRole('link', { name: /Register As A Legal Vet.*Registration Fee/ })).toHaveAttribute('href', '/vet-registration');
    const trigger = screen.getAllByRole('button', { name: 'Verify a Surgeon' }).at(0);
    if (!trigger) throw new Error('Verification action is missing');
    fireEvent.click(trigger);
    expect(screen.getByRole('img', { name: 'CVSZ crest' })).toHaveAttribute('width', '48');
    const verificationField = screen.getByLabelText(/Vet Number, Full or Partial Name, or Mobile Number/);
    expect(screen.getAllByLabelText(/Vet Number, Full or Partial Name, or Mobile Number/)).toHaveLength(1);
    fireEvent.change(verificationField, { target: { value: 'Test' } });
    fireEvent.click(screen.getByRole('button', { name: 'Verify Surgeon' }));
    expect(await screen.findByText(/Registration number: CVSZ\/12345/)).toBeInTheDocument();
    expect(screen.getByText('Active — subscription current')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      new URL('https://cvsz.supabase.co/rest/v1/rpc/verify_veterinarian'),
      expect.objectContaining({ body: JSON.stringify({ p_query: 'Test' }) }),
    );
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify([]), { status: 200 }));
    fireEvent.click(screen.getByRole('button', { name: 'Search again' }));
    fireEvent.change(screen.getByLabelText(/Vet Number, Full or Partial Name, or Mobile Number/), { target: { value: '0771234567' } });
    fireEvent.click(screen.getByRole('button', { name: 'Verify Surgeon' }));
    expect(await screen.findByText(/No currently active registration/)).toHaveTextContent('This does not confirm that the person is unregistered');
    expect(fetchMock).toHaveBeenLastCalledWith(
      new URL('https://cvsz.supabase.co/rest/v1/rpc/verify_veterinarian'),
      expect.objectContaining({ body: JSON.stringify({ p_query: '0771234567' }) }),
    );
  });
});

describe('Payments cart', () => {
  it('persists selected services on the cart page and removes them', async () => {
    const router = createRouter({ routeTree, history: createMemoryHistory({ initialEntries: ['/'] }), context: { queryClient: new QueryClient() } });
    await router.load();
    render(<RouterProvider router={router} />);

    expect(document.querySelector('.mobile-cart-float')).not.toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Secondary navigation' }).querySelector('a[href="/complaints"]')).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Main navigation' })?.querySelector('a[href="/complaints"]')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Payments' }));
    expect(screen.getAllByRole('button', { name: 'Add to cart' })).toHaveLength(6);
    for (const service of ['Registration fee', 'Certificate of registration', 'Annual fee', 'Surgery licencing fee', 'Hospital Licensing fees', 'Letter of Good Standing']) {
      expect(screen.getByRole('heading', { name: service })).toBeInTheDocument();
    }
    expect(screen.getAllByText('Confirm fees in CVSZ Connect')).toHaveLength(6);
    fireEvent.click(screen.getAllByRole('button', { name: 'Add to cart' })[0]!);
    expect(await screen.findByRole('heading', { name: 'Your cart' })).toBeInTheDocument();
    const mobileCartButton = document.querySelector('.mobile-cart-float a');
    expect(mobileCartButton).toHaveAccessibleName('Open cart, 1 item');

    expect(screen.getByRole('heading', { name: 'Registration fee' })).toBeInTheDocument();
    expect(screen.getByText('Confirm current fees in CVSZ Connect')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Create an account and subscribe' })).toHaveAttribute('href', cvszConnectAppUrl);
    expect(screen.queryByLabelText('Email address')).not.toBeInTheDocument();
    await waitFor(() => expect(window.localStorage.getItem('cvsz-payment-cart')).toBe('["registration-fee"]'));

    cleanup();
    const restoredRouter = createRouter({ routeTree, history: createMemoryHistory({ initialEntries: ['/cart'] }), context: { queryClient: new QueryClient() } });
    await restoredRouter.load();
    render(<RouterProvider router={restoredRouter} />);
    expect(await screen.findByRole('heading', { name: 'Registration fee' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Remove Registration fee from cart' }));
    expect(screen.getByRole('heading', { name: 'Your cart is empty' })).toBeInTheDocument();
  });
});

describe('Council articles', () => {
  it('shows the three articles and links to official updates without sample labels', async () => {
    const router = createRouter({ routeTree, history: createMemoryHistory({ initialEntries: ['/news'] }), context: { queryClient: new QueryClient() } });
    await router.load();
    render(<RouterProvider router={router} />);

    expect(screen.getByRole('link', { name: 'View official Council news' })).toHaveAttribute('href', 'https://cvsz.co.zw/index.php/news/');
    expect(screen.queryByText(/sample article|sample educational content/i)).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Why registration with the Council matters' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Keeping veterinary practice current in a changing world' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'One Health: a shared responsibility' })).toBeInTheDocument();
  });
});

describe('Council email contacts', () => {
  it('uses the new Registrar and admin email addresses', async () => {
    const router = createRouter({ routeTree, history: createMemoryHistory({ initialEntries: ['/contact'] }), context: { queryClient: new QueryClient() } });
    await router.load();
    render(<RouterProvider router={router} />);

    expect(screen.getAllByRole('link', { name: 'registrar@cvsz.co.zw' })[0]).toHaveAttribute('href', 'mailto:registrar@cvsz.co.zw');
    expect(screen.getAllByRole('link', { name: 'admin@cvsz.co.zw' })[0]).toHaveAttribute('href', 'mailto:admin@cvsz.co.zw');
  });
});