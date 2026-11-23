
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';

import '../core/api_client.dart';
import '../core/theme.dart';

class BookingScreen extends StatefulWidget {
  final Map<String, dynamic>? prefilledData;

  const BookingScreen({
    super.key,
    this.prefilledData,
  });

  @override
  State<BookingScreen> createState() => _BookingScreenState();
}

class _BookingScreenState extends State<BookingScreen> {
  List<dynamic> _services = [];

  bool _loading = false;
  bool _submitting = false;
  String? _serviceError;

  String? _selectedServiceId;
  String? _selectedServiceName;

  DateTime _scheduledDate =
      DateTime.now().add(const Duration(days: 2));

  final _addressCtrl = TextEditingController();
  final _notesCtrl = TextEditingController();

  String _timeSlot = '10:00 AM - 12:00 PM';

  static const _timeSlots = [
    '09:00 AM - 11:00 AM',
    '10:00 AM - 12:00 PM',
    '11:00 AM - 01:00 PM',
    '02:00 PM - 04:00 PM',
    '03:00 PM - 05:00 PM',
    '05:00 PM - 07:00 PM',
  ];

  @override
  void initState() {
    super.initState();

    final prefilled = widget.prefilledData;

    if (prefilled != null) {
      _selectedServiceName =
          prefilled['serviceName']?.toString();

      _selectedServiceId =
          prefilled['serviceId']?.toString();

      _addressCtrl.text =
          prefilled['address']?.toString() ?? '';

      _notesCtrl.text =
          prefilled['notes']?.toString() ?? '';
    }

    _fetchServices();
  }

  @override
  void dispose() {
    _addressCtrl.dispose();
    _notesCtrl.dispose();
    super.dispose();
  }

  // Load services from the existing backend.
  Future<void> _fetchServices() async {
    setState(() {
      _loading = true;
      _serviceError = null;
    });

    try {
      final response = await apiClient.dio.get('/services');

      final responseData = response.data['data'];

      List<dynamic> services = [];

      if (responseData is List) {
        services = responseData;
      } else if (responseData is Map &&
          responseData['services'] is List) {
        services = responseData['services'] as List;
      }

      if (!mounted) return;

      setState(() {
        _services = services;
      });

      // Restore the preselected service if it exists.
      if (_selectedServiceId == null &&
          _selectedServiceName != null) {
        final match = services.where((service) {
          return service is Map &&
              service['name']?.toString() ==
                  _selectedServiceName;
        });

        if (match.isNotEmpty) {
          final service = match.first;

          setState(() {
            _selectedServiceId =
                service['_id']?.toString();
          });
        }
      }
    } catch (e) {
      if (!mounted) return;

      setState(() {
        _serviceError = apiError(
          e,
          'Unable to load services. Please try again.',
        );
      });
    } finally {
      if (mounted) {
        setState(() => _loading = false);
      }
    }
  }

  Future<void> _pickDate() async {
    final picked = await showDatePicker(
      context: context,
      initialDate: _scheduledDate,
      firstDate: DateTime.now().add(
        const Duration(days: 1),
      ),
      lastDate: DateTime.now().add(
        const Duration(days: 90),
      ),
      builder: (context, child) {
        return Theme(
          data: ThemeData.light().copyWith(
            colorScheme: const ColorScheme.light(
              primary: InterioXColors.charcoal,
              onPrimary: InterioXColors.mutedGold,
            ),
          ),
          child: child!,
        );
      },
    );

    if (picked != null && mounted) {
      setState(() {
        _scheduledDate = picked;
      });
    }
  }

  void _selectService(Map<String, dynamic> service) {
    setState(() {
      _selectedServiceId = service['_id']?.toString();
      _selectedServiceName = service['name']?.toString();
    });
  }

  // Submit booking to the existing Express backend.
  Future<void> _submitBooking() async {
    if (_selectedServiceId == null ||
        _selectedServiceId!.isEmpty) {
      _showMessage('Please select a valid service.');
      return;
    }

    if (_addressCtrl.text.trim().isEmpty) {
      _showMessage('Please enter your service address.');
      return;
    }

    if (_submitting) return;

    setState(() => _submitting = true);

    try {
      final payload = {
        'requestType': 'service',
        'serviceId': _selectedServiceId,
        'serviceCategory': _selectedServiceName,
        'scheduledDate': _scheduledDate.toIso8601String(),
        'timeSlot': _timeSlot,
        'address': _addressCtrl.text.trim(),
        'notes': _notesCtrl.text.trim(),
      };

      await apiClient.dio.post(
        '/bookings',
        data: payload,
      );

      if (!mounted) return;

      _showSuccessDialog();
    } catch (e) {
      if (!mounted) return;

      _showMessage(
        apiError(e, 'Unable to create booking. Please try again.'),
      );
    } finally {
      if (mounted) {
        setState(() => _submitting = false);
      }
    }
  }

  void _showMessage(String message) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(message),
        behavior: SnackBarBehavior.floating,
      ),
    );
  }

  void _showSuccessDialog() {
    showDialog(
      context: context,
      barrierDismissible: false,
      builder: (dialogContext) {
        return AlertDialog(
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(20),
          ),
          title: const Row(
            children: [
              Icon(
                Icons.check_circle,
                color: Colors.green,
                size: 28,
              ),
              SizedBox(width: 10),
              Expanded(
                child: Text('Booking Confirmed!'),
              ),
            ],
          ),
          content: Text(
            'Your ${_selectedServiceName ?? 'service'} booking '
            'has been submitted for '
            '${DateFormat('d MMM yyyy').format(_scheduledDate)}.\n\n'
            'Time: $_timeSlot\n\n'
            'Our team will contact you to confirm the appointment '
            'and provide further details.',
          ),
          actions: [
            TextButton(
              onPressed: () {
                Navigator.pop(dialogContext);
                context.go('/projects');
              },
              child: const Text(
                'View My Projects',
                style: TextStyle(
                  color: InterioXColors.charcoal,
                ),
              ),
            ),
            ElevatedButton(
              onPressed: () {
                Navigator.pop(dialogContext);
                context.go('/');
              },
              style: ElevatedButton.styleFrom(
                backgroundColor: InterioXColors.charcoal,
                foregroundColor: InterioXColors.mutedGold,
              ),
              child: const Text('Done'),
            ),
          ],
        );
      },
    );
  }

  InputDecoration _inputDecor(
    String label, {
    IconData? icon,
  }) {
    return InputDecoration(
      labelText: label,
      labelStyle: const TextStyle(
        color: InterioXColors.neutralGrey,
      ),
      prefixIcon: icon != null
          ? Icon(
              icon,
              color: InterioXColors.mutedGold,
              size: 20,
            )
          : null,
      filled: true,
      fillColor: InterioXColors.surfaceWhite,
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: BorderSide.none,
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: const BorderSide(
          color: InterioXColors.mutedGold,
        ),
      ),
    );
  }

  Widget _sectionTitle(String title, String subtitle) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          title,
          style: const TextStyle(
            fontWeight: FontWeight.bold,
            fontSize: 16,
            color: InterioXColors.charcoal,
          ),
        ),
        const SizedBox(height: 4),
        Text(
          subtitle,
          style: const TextStyle(
            fontSize: 12,
            color: InterioXColors.neutralGrey,
          ),
        ),
      ],
    );
  }

  Widget _buildServiceList(NumberFormat fmt) {
    if (_serviceError != null) {
      return Container(
        padding: const EdgeInsets.all(20),
        decoration: BoxDecoration(
          color: InterioXColors.surfaceWhite,
          borderRadius: BorderRadius.circular(14),
        ),
        child: Column(
          children: [
            const Icon(
              Icons.cloud_off_outlined,
              size: 35,
              color: InterioXColors.neutralGrey,
            ),
            const SizedBox(height: 10),
            Text(
              _serviceError!,
              textAlign: TextAlign.center,
              style: const TextStyle(
                color: InterioXColors.neutralGrey,
              ),
            ),
            const SizedBox(height: 10),
            OutlinedButton.icon(
              onPressed: _fetchServices,
              icon: const Icon(Icons.refresh),
              label: const Text('Retry'),
            ),
          ],
        ),
      );
    }

    if (_services.isEmpty) {
      return Container(
        padding: const EdgeInsets.all(20),
        decoration: BoxDecoration(
          color: InterioXColors.surfaceWhite,
          borderRadius: BorderRadius.circular(14),
        ),
        child: const Text(
          'No services are currently available.',
          textAlign: TextAlign.center,
        ),
      );
    }

    return SizedBox(
      height: 125,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        itemCount: _services.length,
        separatorBuilder: (_, __) =>
            const SizedBox(width: 10),
        itemBuilder: (_, index) {
          final service =
              _services[index] as Map<String, dynamic>;

          final serviceId = service['_id']?.toString();

          final selected =
              _selectedServiceId == serviceId &&
              serviceId != null;

          final name =
              service['name']?.toString() ?? 'Service';

          final price = service['startingPrice'];

          return GestureDetector(
            onTap: serviceId == null
                ? null
                : () => _selectService(service),
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 180),
              width: 155,
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: selected
                    ? InterioXColors.charcoal
                    : InterioXColors.surfaceWhite,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(
                  color: selected
                      ? InterioXColors.mutedGold
                      : Colors.black12,
                  width: selected ? 1.5 : 1,
                ),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Icon(
                    Icons.home_repair_service_outlined,
                    color: selected
                        ? InterioXColors.mutedGold
                        : InterioXColors.neutralGrey,
                  ),
                  const SizedBox(height: 8),
                  Text(
                    name,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.bold,
                      color: selected
                          ? InterioXColors.mutedGold
                          : InterioXColors.charcoal,
                    ),
                  ),
                  const Spacer(),
                  Text(
                    price is num
                        ? 'From ${fmt.format(price)}'
                        : 'Price on request',
                    style: TextStyle(
                      fontSize: 11,
                      color: selected
                          ? Colors.white70
                          : InterioXColors.neutralGrey,
                    ),
                  ),
                ],
              ),
            ),
          );
        },
      ),
    );
  }

  Widget _buildDatePicker() {
    return InkWell(
      onTap: _pickDate,
      borderRadius: BorderRadius.circular(12),
      child: Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: InterioXColors.surfaceWhite,
          borderRadius: BorderRadius.circular(12),
        ),
        child: Row(
          children: [
            const Icon(
              Icons.calendar_month_outlined,
              color: InterioXColors.mutedGold,
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Text(
                DateFormat('EEEE, d MMMM yyyy')
                    .format(_scheduledDate),
                style: const TextStyle(
                  fontWeight: FontWeight.w500,
                  color: InterioXColors.charcoal,
                ),
              ),
            ),
            const Icon(
              Icons.chevron_right,
              color: InterioXColors.neutralGrey,
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildTimeSlots() {
    return Wrap(
      spacing: 8,
      runSpacing: 8,
      children: _timeSlots.map((slot) {
        final selected = _timeSlot == slot;

        return InkWell(
          onTap: () {
            setState(() => _timeSlot = slot);
          },
          borderRadius: BorderRadius.circular(10),
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 150),
            padding: const EdgeInsets.symmetric(
              horizontal: 12,
              vertical: 10,
            ),
            decoration: BoxDecoration(
              color: selected
                  ? InterioXColors.charcoal
                  : InterioXColors.surfaceWhite,
              borderRadius: BorderRadius.circular(10),
              border: Border.all(
                color: selected
                    ? InterioXColors.mutedGold
                    : Colors.black12,
              ),
            ),
            child: Text(
              slot,
              style: TextStyle(
                fontSize: 12,
                color: selected
                    ? InterioXColors.mutedGold
                    : InterioXColors.charcoal,
                fontWeight: selected
                    ? FontWeight.bold
                    : FontWeight.normal,
              ),
            ),
          ),
        );
      }).toList(),
    );
  }

  @override
  Widget build(BuildContext context) {
    final fmt = NumberFormat.currency(
      locale: 'en_IN',
      symbol: '₹',
      decimalDigits: 0,
    );

    return Scaffold(
      backgroundColor: InterioXColors.warmIvory,
      appBar: AppBar(
        backgroundColor: InterioXColors.warmIvory,
        elevation: 0,
        leading: const BackButton(
          color: InterioXColors.charcoal,
        ),
        title: const Text(
          'Book a Service',
          style: TextStyle(
            color: InterioXColors.charcoal,
            fontWeight: FontWeight.bold,
          ),
        ),
      ),
      body: _loading
          ? const Center(
              child: CircularProgressIndicator(
                color: InterioXColors.mutedGold,
              ),
            )
          : ListView(
              padding: const EdgeInsets.all(20),
              children: [
                // Intro
                Container(
                  padding: const EdgeInsets.all(18),
                  decoration: BoxDecoration(
                    color: InterioXColors.charcoal,
                    borderRadius: BorderRadius.circular(18),
                  ),
                  child: const Row(
                    children: [
                      Icon(
                        Icons.calendar_month,
                        color: InterioXColors.mutedGold,
                        size: 35,
                      ),
                      SizedBox(width: 14),
                      Expanded(
                        child: Column(
                          crossAxisAlignment:
                              CrossAxisAlignment.start,
                          children: [
                            Text(
                              'Plan Your Home Transformation',
                              style: TextStyle(
                                color: Colors.white,
                                fontSize: 15,
                                fontWeight: FontWeight.bold,
                              ),
                            ),
                            SizedBox(height: 5),
                            Text(
                              'Choose a service and preferred appointment.',
                              style: TextStyle(
                                color: Colors.white70,
                                fontSize: 12,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),

                const SizedBox(height: 25),

                _sectionTitle(
                  '1. Select Service',
                  'Choose the service you need.',
                ),

                const SizedBox(height: 12),

                _buildServiceList(fmt),

                const SizedBox(height: 24),

                _sectionTitle(
                  '2. Preferred Date',
                  'Choose a convenient appointment date.',
                ),

                const SizedBox(height: 12),

                _buildDatePicker(),

                const SizedBox(height: 22),

                _sectionTitle(
                  '3. Time Slot',
                  'Select your preferred time.',
                ),

                const SizedBox(height: 12),

                _buildTimeSlots(),

                const SizedBox(height: 24),

                _sectionTitle(
                  '4. Service Address',
                  'Where should our team visit?',
                ),

                const SizedBox(height: 12),

                TextField(
                  controller: _addressCtrl,
                  maxLines: 2,
                  decoration: _inputDecor(
                    'Enter your complete address',
                    icon: Icons.location_on_outlined,
                  ),
                ),

                const SizedBox(height: 18),

                _sectionTitle(
                  '5. Additional Notes',
                  'Share any special requirements (optional).',
                ),

                const SizedBox(height: 12),

                TextField(
                  controller: _notesCtrl,
                  maxLines: 3,
                  decoration: _inputDecor(
                    'Describe your requirements',
                    icon: Icons.notes,
                  ),
                ),

                const SizedBox(height: 28),

                // Booking summary
                Container(
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    color: InterioXColors.surfaceWhite,
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(
                      color: Colors.black12,
                    ),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        'Booking Summary',
                        style: TextStyle(
                          fontSize: 15,
                          fontWeight: FontWeight.bold,
                          color: InterioXColors.charcoal,
                        ),
                      ),
                      const SizedBox(height: 12),
                      _summaryRow(
                        'Service',
                        _selectedServiceName ?? 'Not selected',
                      ),
                      _summaryRow(
                        'Date',
                        DateFormat('d MMM yyyy')
                            .format(_scheduledDate),
                      ),
                      _summaryRow(
                        'Time',
                        _timeSlot,
                      ),
                    ],
                  ),
                ),

                const SizedBox(height: 24),

                SizedBox(
                  width: double.infinity,
                  child: ElevatedButton(
                    onPressed:
                        _submitting ? null : _submitBooking,
                    style: ElevatedButton.styleFrom(
                      backgroundColor: InterioXColors.charcoal,
                      foregroundColor: InterioXColors.mutedGold,
                      disabledBackgroundColor:
                          InterioXColors.neutralGrey,
                      padding: const EdgeInsets.symmetric(
                        vertical: 17,
                      ),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(14),
                      ),
                    ),
                    child: _submitting
                        ? const SizedBox(
                            height: 22,
                            width: 22,
                            child: CircularProgressIndicator(
                              strokeWidth: 2,
                              color: InterioXColors.mutedGold,
                            ),
                          )
                        : const Text(
                            'Confirm Booking',
                            style: TextStyle(
                              fontSize: 16,
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                  ),
                ),

                const SizedBox(height: 15),

                const Center(
                  child: Text(
                    'Our team will contact you to confirm your booking.',
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      fontSize: 11,
                      color: InterioXColors.neutralGrey,
                    ),
                  ),
                ),
              ],
            ),
    );
  }

  Widget _summaryRow(String label, String value) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 9),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 75,
            child: Text(
              label,
              style: const TextStyle(
                fontSize: 12,
                color: InterioXColors.neutralGrey,
              ),
            ),
          ),
          Expanded(
            child: Text(
              value,
              style: const TextStyle(
                fontSize: 12,
                fontWeight: FontWeight.w600,
                color: InterioXColors.charcoal,
              ),
            ),
          ),
        ],
      ),
    );
  }
}
