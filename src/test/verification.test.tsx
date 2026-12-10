import { describe, expect, it, vi, afterEach, beforeEach } from 'vitest';
import { render, screen, fireEvent, act, cleanup, waitFor } from '@testing-library/react';
import { QueryClient } from '@tanstack/react-query';
import { createRouter, createMemoryHistory, RouterProvider } from '@tanstack/react-router';
import { routeTree } from '@/routeTree.gen';
import { validateSurgeon } from '@/lib/council';
import { checkPaynowOrder, initiatePaynowCheckout } from '@/lib/paynow';

afterEach(() => { cleanup(); vi.useRealTimers(); });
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
  vi.mocked(checkPaynowOrder).mockReset();
  vi.mocked(initiatePaynowCheckout).mockReset();
});
vi.mock('@/lib/paynow', () => ({
  checkPaynowOrder: vi.fn(),
  initiatePaynowCheckout: vi.fn(),
}));
describe('Surgeon verification safeguards', () => {
  it('requires a surgeon name and permits no registration number', () => {
    expect(validateSurgeon('   ')).toBe('Please enter the surgeon’s full name.');
    expect(validateSurgeon('Dr Test Surgeon')).toBeNull();
  });
  it('never reports a registration result after submitting a name', async () => {
    const router = createRouter({ routeTree, history: createMemoryHistory({ initialEntries: ['/professions'] }), context: { queryClient: new QueryClient() } });
    await router.load();
    render(<RouterProvider router={router} />);
    expect(screen.getByRole('link', { name: 'CVSZ home' })).toHaveClass('header-crest-contained');
    expect(screen.getByRole('link', { name: 'Chat with the Council on WhatsApp' })).toHaveAttribute('href', 'https://wa.me/263772347291');
    fireEvent.click(screen.getByRole('button', { name: 'Login / Register' }));
    expect(screen.getByRole('link', { name: 'Access Vet Account' })).toHaveAttribute('href', '/vet-account');
    expect(screen.getByRole('link', { name: /Register As A Legal Vet.*Registration Fee/ })).toHaveAttribute('href', '/vet-registration');
    const trigger = screen.getAllByRole('button', { name: 'Verify a Surgeon' }).at(0);
    if (!trigger) throw new Error('Verification action is missing');
    fireEvent.click(trigger);
    expect(screen.getByRole('img', { name: 'CVSZ crest' })).toHaveAttribute('width', '48');
    fireEvent.change(screen.getByLabelText(/Surgeon’s Full Name/), { target: { value: 'Dr Test Surgeon' } });
    vi.useFakeTimers();
    fireEvent.click(screen.getByRole('button', { name: 'Verify Surgeon' }));
    expect(screen.getByRole('status').textContent).toBe('Verifying Vet, Please wait...');
    await act(async () => { vi.advanceTimersByTime(2400); });
    expect(screen.getByRole('status').textContent).toBe('Live verification is not yet available. Please contact the Council for official confirmation.');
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
    expect(screen.getAllByRole('button', { name: 'Pay this' })).toHaveLength(6);
    for (const service of ['Registration fee', 'Certificate of registration', 'Annual fee', 'Surgery licencing fee', 'Hospital Licensing fees', 'Letter of Good Standing']) {
      expect(screen.getByRole('heading', { name: service })).toBeInTheDocument();
    }
    for (const amount of ['$125', '$25', '$150', '$250', '$300', '$75']) {
      expect(screen.getByText(amount)).toBeInTheDocument();
    }
    fireEvent.click(screen.getAllByRole('button', { name: 'Pay this' })[0]!);
    expect(await screen.findByRole('heading', { name: 'Your cart' })).toBeInTheDocument();
    const mobileCartButton = document.querySelector('.mobile-cart-float a');
    expect(mobileCartButton).toHaveAccessibleName('Open cart, 1 item');

    expect(screen.getByRole('heading', { name: 'Registration fee' })).toBeInTheDocument();
    expect(screen.getByText('$125 USD')).toBeInTheDocument();
    await waitFor(() => expect(window.localStorage.getItem('cvsz-payment-cart')).toBe('["registration-fee"]'));

    cleanup();
    const restoredRouter = createRouter({ routeTree, history: createMemoryHistory({ initialEntries: ['/cart'] }), context: { queryClient: new QueryClient() } });
    await restoredRouter.load();
    render(<RouterProvider router={restoredRouter} />);
    expect(await screen.findByRole('heading', { name: 'Registration fee' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Remove Registration fee from cart' }));
    expect(screen.getByRole('heading', { name: 'Your cart is empty' })).toBeInTheDocument();
  });

  it('shows checkout configuration errors instead of claiming payment succeeded', async () => {
    vi.mocked(initiatePaynowCheckout).mockRejectedValue(new Error('Paynow checkout is not configured.'));
    const router = createRouter({ routeTree, history: createMemoryHistory({ initialEntries: ['/'] }), context: { queryClient: new QueryClient() } });
    await router.load();
    render(<RouterProvider router={router} />);

    fireEvent.click(screen.getByRole('button', { name: 'Payments' }));
    fireEvent.click(screen.getAllByRole('button', { name: 'Pay this' })[0]!);
    await screen.findByLabelText('Email address');
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'client@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Continue to Paynow' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Paynow checkout is not configured.');
    expect(initiatePaynowCheckout).toHaveBeenCalledWith({ data: { items: ['registration-fee'], email: 'client@example.com' } });
  });

  it('shows a verified Paynow payment result for its reference', async () => {
    vi.mocked(checkPaynowOrder).mockResolvedValue({
      reference: 'CVSZ-00000000-0000-4000-8000-000000000000',
      amount: 125,
      items: ['registration-fee'],
      status: 'paid',
    });
    const router = createRouter({ routeTree, history: createMemoryHistory({ initialEntries: ['/cart?reference=CVSZ-00000000-0000-4000-8000-000000000000'] }), context: { queryClient: new QueryClient() } });
    await router.load();
    render(<RouterProvider router={router} />);

    expect(await screen.findByRole('heading', { name: 'Payment confirmed' })).toBeInTheDocument();
    expect(screen.getByText('Paynow has confirmed your payment of $125 USD.')).toBeInTheDocument();
    expect(checkPaynowOrder).toHaveBeenCalledWith({ data: { reference: 'CVSZ-00000000-0000-4000-8000-000000000000' } });
  });
});

describe('Council articles', () => {
  it('shows the three articles and links to official updates without sample labels', async () => {
    const router = createRouter({ routeTree, history: createMemoryHistory({ initialEntries: ['/news'] }), context: { queryClient: new QueryClient() } });
    await router.load();
    render(<RouterProvider router={router} />);

    expect(screen.getByRole('link', { name: 'View official Council news' })).toHaveAttribute('href', 'https://cvsz.org/index.php/news/');
    expect(screen.queryByText(/sample article|sample educational content/i)).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Why registration with the Council matters' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Keeping veterinary practice current in a changing world' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'One Health: a shared responsibility' })).toBeInTheDocument();
  });
});