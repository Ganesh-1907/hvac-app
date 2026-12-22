export type TourId = 'visitor' | 'customer' | 'vendor-application' | 'vendor' | 'admin'
/** `page` is opened first. `target` matches a data-tour attribute; a step whose target is not on the page is passed over. */
export type Step = { page: string; target: string; title: string; does: string; next: string }

export const TOURS: Record<TourId, Step[]> = {
  visitor: [
    { page: '/', target: 'book', title: 'Book a service', does: 'This button starts a new HVAC booking.', next: 'You choose your site type, services and a time slot.' },
    { page: '/', target: 'sectors', title: 'Choose your sector', does: 'Tap your type of building to see only the services and prices for it.', next: 'It opens the booking form with that sector already chosen.' },
    { page: '/', target: 'signin', title: 'Sign in or create an account', does: 'Create a free account with your email.', next: 'You can fill the booking form first and sign in only when you pay.' },
  ],
  customer: [
    { page: '/my-bookings', target: 'new-booking', title: 'Start a booking', does: 'This button opens the booking form.', next: 'Choose sector, services, site and slot. The price with GST is always visible before you pay.' },
    { page: '/my-bookings', target: 'booking-tabs', title: 'Your bookings', does: 'See active, past and all bookings here.', next: 'Tap a booking to follow the vendor and technician live.' },
    { page: '/my-bookings', target: 'bell', title: 'Alerts', does: 'You are told here when something needs you, such as a price change to approve.', next: 'Open the alert, then approve or reject. After the job, download your GST invoice and rate the service.' },
    { page: '/my-bookings', target: 'help', title: 'Need this again?', does: 'This button replays the guide at any time.', next: 'You are ready. Start with New booking.' },
  ],
  'vendor-application': [
    { page: '/vendor/application', target: 'app-documents', title: 'Upload your documents', does: 'Add your GST certificate and Aadhaar here.', next: 'Then fill in your business details.' },
    { page: '/vendor/application', target: 'app-form', title: 'Business details', does: 'Tell us where you work, how far you travel and which services you offer.', next: 'This decides which orders you will receive.' },
    { page: '/vendor/application', target: 'app-submit', title: 'Send for approval', does: 'This button sends your application to our team.', next: 'We email you when it is approved. Your orders screen then opens.' },
  ],
  vendor: [
    { page: '/vendor', target: 'vendor-availability', title: 'Go online or offline', does: 'Switch this off when you cannot take new orders.', next: 'Jobs you already accepted stay with you.' },
    { page: '/vendor/team', target: 'add-technician', title: 'Add your technicians', does: 'Add everyone who can go to a site.', next: 'You can only receive orders when a technician is free in that slot.' },
    { page: '/vendor/orders', target: 'order-tabs', title: 'Accept or reject orders', does: 'New orders appear here with a countdown.', next: 'After you accept, choose a technician before the second timer ends, or the order moves to another vendor.' },
    { page: '/vendor/calendar', target: 'calendar', title: 'Your calendar', does: 'See which jobs are on each day.', next: 'Open a job to mark it on the way, started and completed.' },
    { page: '/vendor/commission', target: 'commission', title: 'Your money', does: 'See each invoice, our commission and your payout.', next: 'The bank reference appears here when you are paid.' },
    { page: '/vendor/analytics', target: 'analytics', title: 'Your performance', does: 'See ratings, acceptance rate and work done.', next: 'Better ratings and quick answers bring you more orders.' },
  ],
  admin: [
    { page: '/admin', target: 'kpis', title: 'Today at a glance', does: 'These boxes show what is happening and what needs you.', next: 'Tap a box to open that list.' },
    { page: '/admin/vendor-requests', target: 'requests', title: 'Approve vendors', does: 'New vendors wait here. Check their documents and tick the 5 checks.', next: 'Approve, reject with a reason, or ask for more information.' },
    { page: '/admin/bookings', target: 'bookings', title: 'Every booking', does: 'Search and filter all bookings. Those with a problem are marked.', next: 'Open one to move it to another vendor, or to cancel and refund it.' },
    { page: '/admin/services', target: 'services', title: 'Services and prices', does: 'Change prices, sectors, cities and localities here.', next: 'New prices apply to new bookings only.' },
    { page: '/admin/reports', target: 'reports', title: 'Reports and turnover', does: 'See daily turnover, vendors by city, rankings and customers.', next: 'Use Download to get any report for Excel.' },
    { page: '/admin/finance', target: 'finance', title: 'Commission and payouts', does: 'See what each vendor is owed.', next: 'Record a payment with its bank reference after you pay them.' },
    { page: '/admin/settings', target: 'settings', title: 'Platform settings', does: 'Change commission, timers, GST and refund rules.', next: 'Changes apply to new work only, and are saved in the activity log.' },
  ],
}
