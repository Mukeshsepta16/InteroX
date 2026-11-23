import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import '../core/api_client.dart';
import '../core/theme.dart';
import '../widgets/status_chip.dart';

class QuotationsScreen extends StatefulWidget {
  const QuotationsScreen({super.key});

  @override
  State<QuotationsScreen> createState() => _QuotationsScreenState();
}

class _QuotationsScreenState extends State<QuotationsScreen> {
  List<dynamic> _quotations = [];
  bool _loading = false;

  @override
  void initState() {
    super.initState();
    _fetchQuotations();
  }

  Future<void> _fetchQuotations() async {
    setState(() => _loading = true);
    try {
      final res = await apiClient.dio.get('/quotations');
      setState(() => _quotations = res.data['data'] as List? ?? []);
    } catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Failed to load: $e')));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _respond(Map<String, dynamic> q, String decision) async {
    Navigator.pop(context);
    try {
      await apiClient.dio.post('/quotations/${q['_id']}/respond', data: {'decision': decision});
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
        content: Text(decision == 'approve'
            ? 'Quotation accepted! Our team will schedule your project shortly.'
            : 'Quotation declined.'),
        backgroundColor: decision == 'approve' ? Colors.green : null,
      ));
      _fetchQuotations();
    } catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(apiError(e))));
    }
  }

  void _showDetail(Map<String, dynamic> q) {
    final fmt = NumberFormat.currency(locale: 'en_IN', symbol: '₹', decimalDigits: 0);
    final items = (q['items'] as List?) ?? [];

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (_) => DraggableScrollableSheet(
        initialChildSize: 0.75,
        maxChildSize: 0.95,
        minChildSize: 0.5,
        builder: (_, ctrl) => Container(
          decoration: const BoxDecoration(
            color: InterioXColors.surfaceWhite,
            borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
          ),
          child: ListView(
            controller: ctrl,
            padding: const EdgeInsets.all(24),
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text(
                      q['quotationNumber'] as String? ?? 'Quotation',
                      style: const TextStyle(fontSize: 18, fontWeight: FontWeight.bold, color: InterioXColors.charcoal),
                    ),
                  ),
                  StatusChip(status: q['status'] as String? ?? 'Pending'),
                ],
              ),
              const SizedBox(height: 4),
              Text(
                q['title'] as String? ?? '',
                style: const TextStyle(color: InterioXColors.neutralGrey),
              ),
              const Divider(height: 24),

              // Items
              const Text('Line Items', style: TextStyle(fontWeight: FontWeight.bold, color: InterioXColors.charcoal)),
              const SizedBox(height: 8),
              ...items.map((item) {
                final i = item as Map<String, dynamic>;
                return Padding(
                  padding: const EdgeInsets.symmetric(vertical: 6),
                  child: Row(
                    children: [
                      Expanded(child: Text(i['description'] as String? ?? '')),
                      Text('${i['quantity'] ?? 1} × ${fmt.format(i['unitPrice'] ?? 0)}',
                          style: const TextStyle(color: InterioXColors.neutralGrey, fontSize: 13)),
                      const SizedBox(width: 10),
                      Text(fmt.format(i['amount'] ?? 0), style: const TextStyle(fontWeight: FontWeight.w500)),
                    ],
                  ),
                );
              }),

              const Divider(height: 24),
              _summaryRow('Subtotal', fmt.format(q['subtotal'] ?? 0)),
              if ((q['discount'] ?? 0) > 0) _summaryRow('Discount', '- ${fmt.format(q['discount'])}', color: Colors.green),
              _summaryRow('Tax (${q['taxPercent'] ?? 18}%)', fmt.format(q['taxAmount'] ?? 0)),
              const Divider(height: 16),
              _summaryRow('Total', fmt.format(q['totalAmount'] ?? 0), bold: true, large: true),

              const SizedBox(height: 20),
              if ((q['status'] as String? ?? '') == 'sent')
                Row(
                  children: [
                    Expanded(
                      child: OutlinedButton(
                        onPressed: () => _respond(q, 'reject'),
                        style: OutlinedButton.styleFrom(
                          side: const BorderSide(color: Colors.red),
                          foregroundColor: Colors.red,
                          padding: const EdgeInsets.symmetric(vertical: 14),
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                        ),
                        child: const Text('Decline'),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: ElevatedButton(
                        onPressed: () => _respond(q, 'approve'),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: InterioXColors.charcoal,
                          foregroundColor: InterioXColors.mutedGold,
                          padding: const EdgeInsets.symmetric(vertical: 14),
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                        ),
                        child: const Text('Accept', style: TextStyle(fontWeight: FontWeight.bold)),
                      ),
                    ),
                  ],
                ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _summaryRow(String label, String value, {bool bold = false, bool large = false, Color? color}) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 3),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Text(label,
                style: TextStyle(
                  fontWeight: bold ? FontWeight.bold : FontWeight.normal,
                  fontSize: large ? 16 : 14,
                  color: color ?? InterioXColors.charcoal,
                )),
            Text(value,
                style: TextStyle(
                  fontWeight: bold ? FontWeight.bold : FontWeight.normal,
                  fontSize: large ? 18 : 14,
                  color: color ?? InterioXColors.charcoal,
                )),
          ],
        ),
      );

  @override
  Widget build(BuildContext context) {
    final fmt = NumberFormat.currency(locale: 'en_IN', symbol: '₹', decimalDigits: 0);

    return Scaffold(
      backgroundColor: InterioXColors.warmIvory,
      body: SafeArea(
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 20, 20, 16),
              child: Row(
                children: [
                  const Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('Quotations', style: TextStyle(fontSize: 22, fontWeight: FontWeight.bold, color: InterioXColors.charcoal)),
                        Text('Review your project estimates', style: TextStyle(color: InterioXColors.neutralGrey, fontSize: 13)),
                      ],
                    ),
                  ),
                  IconButton(onPressed: _fetchQuotations, icon: const Icon(Icons.refresh, color: InterioXColors.mutedGold)),
                ],
              ),
            ),
            Expanded(
              child: _loading
                  ? const Center(child: CircularProgressIndicator(color: InterioXColors.mutedGold))
                  : _quotations.isEmpty
                      ? Center(
                          child: Column(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              Icon(Icons.receipt_long_outlined, size: 64, color: InterioXColors.mutedGold.withValues(alpha: 0.5)),
                              const SizedBox(height: 16),
                              const Text('No Quotations Yet', style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold, color: InterioXColors.charcoal)),
                              const SizedBox(height: 8),
                              const Text('Book a service to receive a quotation', style: TextStyle(color: InterioXColors.neutralGrey)),
                            ],
                          ),
                        )
                      : RefreshIndicator(
                          color: InterioXColors.mutedGold,
                          onRefresh: _fetchQuotations,
                          child: ListView.builder(
                            padding: const EdgeInsets.fromLTRB(16, 0, 16, 32),
                            itemCount: _quotations.length,
                            itemBuilder: (_, i) {
                              final q = _quotations[i] as Map<String, dynamic>;
                              return GestureDetector(
                                onTap: () => _showDetail(q),
                                child: Container(
                                  margin: const EdgeInsets.only(bottom: 12),
                                  padding: const EdgeInsets.all(16),
                                  decoration: BoxDecoration(
                                    color: InterioXColors.surfaceWhite,
                                    borderRadius: BorderRadius.circular(16),
                                    boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: 0.05), blurRadius: 8, offset: const Offset(0, 2))],
                                  ),
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Row(
                                        children: [
                                          Expanded(
                                            child: Text(
                                              q['title'] as String? ?? q['quotationNumber'] as String? ?? 'Quotation',
                                              style: const TextStyle(fontWeight: FontWeight.bold, color: InterioXColors.charcoal),
                                            ),
                                          ),
                                          StatusChip(status: q['status'] as String? ?? 'Pending'),
                                        ],
                                      ),
                                      const SizedBox(height: 8),
                                      Row(
                                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                        children: [
                                          Text(q['quotationNumber'] as String? ?? '', style: const TextStyle(fontSize: 12, color: InterioXColors.neutralGrey)),
                                          Text(
                                            fmt.format(q['totalAmount'] ?? 0),
                                            style: const TextStyle(fontWeight: FontWeight.bold, color: InterioXColors.charcoal, fontSize: 16),
                                          ),
                                        ],
                                      ),
                                      const SizedBox(height: 4),
                                      const Row(
                                        mainAxisAlignment: MainAxisAlignment.end,
                                        children: [
                                          Text('Tap to view details', style: TextStyle(fontSize: 11, color: InterioXColors.mutedGold)),
                                          Icon(Icons.chevron_right, size: 14, color: InterioXColors.mutedGold),
                                        ],
                                      ),
                                    ],
                                  ),
                                ),
                              );
                            },
                          ),
                        ),
            ),
          ],
        ),
      ),
    );
  }
}

