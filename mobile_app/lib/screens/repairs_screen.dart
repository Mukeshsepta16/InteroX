import 'package:flutter/material.dart';
import '../core/api_client.dart';

class RepairsMarketplaceScreen extends StatefulWidget {
  const RepairsMarketplaceScreen({super.key});

  @override
  State<RepairsMarketplaceScreen> createState() => _RepairsMarketplaceScreenState();
}

class _RepairsMarketplaceScreenState extends State<RepairsMarketplaceScreen> {
  String _selectedService = 'Carpentry';
  final _descCtrl = TextEditingController();
  final _addrCtrl = TextEditingController();
  bool _submitting = false;

  Future<void> _submitBooking() async {
    setState(() => _submitting = true);
    try {
      await apiClient.dio.post('/bookings', data: {
        'serviceCategory': _selectedService,
        'description': _descCtrl.text,
        'address': _addrCtrl.text,
        'scheduledDate': DateTime.now().add(const Duration(days: 2)).toIso8601String(),
      });
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Service request submitted! You will receive a quotation shortly.')),
        );
        _descCtrl.clear();
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Booking failed: $e')));
      }
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Small Repairs & Custom Work')),
      body: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          DropdownButtonFormField<String>(
            initialValue: _selectedService,
            decoration: const InputDecoration(labelText: 'Select Service'),
            items: [
              'Carpentry',
              'Wardrobe repairs',
              'Furniture installation',
              'TV units',
              'Custom shelves',
              'Kitchen cabinet repairs',
              'Wall painting',
              'Wallpaper installation',
              'Lighting installation',
              'Electrical work',
              'Plumbing',
              'False ceiling',
              'Furniture polishing',
              'Home maintenance',
              'Custom furniture',
            ].map((s) => DropdownMenuItem(value: s, child: Text(s))).toList(),
            onChanged: (v) => setState(() => _selectedService = v!),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _descCtrl,
            maxLines: 3,
            decoration: const InputDecoration(labelText: 'Describe the issue or custom requirement'),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _addrCtrl,
            decoration: const InputDecoration(labelText: 'Site Address & Pincode'),
          ),
          const SizedBox(height: 18),
          ElevatedButton(
            onPressed: _submitting ? null : _submitBooking,
            child: Text(_submitting ? 'Submitting...' : 'Request Quotation & Book'),
          ),
        ],
      ),
    );
  }
}
