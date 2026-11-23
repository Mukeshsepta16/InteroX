
import 'dart:convert';
import 'dart:typed_data';

import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';
import 'package:intl/intl.dart';

import '../core/api_client.dart';
import '../core/theme.dart';
import '../widgets/before_after_slider.dart';
import '../widgets/ix_button.dart';
import '../widgets/loading_overlay.dart';
import '../widgets/status_chip.dart';

class AiDesignerScreen extends StatefulWidget {
  final String? preselectedStyle;
  final String? referenceImageUrl;

  const AiDesignerScreen({
    super.key,
    this.preselectedStyle,
    this.referenceImageUrl,
  });

  @override
  State<AiDesignerScreen> createState() => _AiDesignerScreenState();
}

class _AiDesignerScreenState extends State<AiDesignerScreen> {
  final _picker = ImagePicker();

  // Cross-platform image handling for Flutter Web and Android.
  Uint8List? _pickedImageBytes;

  final _urlCtrl = TextEditingController();
  final _promptCtrl = TextEditingController();

  String? _roomType;
  String? _designStyle;

  double _budgetInr = 500000;

  final Set<String> _selectedColors = {};

  bool _loading = false;
  String _loadingMsg = 'Analyzing room...';

  List<dynamic> _concepts = [];

  String? _originalImageUrl;
  String? _designId;

  static const _roomTypes = [
    'Bedroom',
    'Living Room',
    'Kitchen',
    'Bathroom',
    'Dining Room',
    'Office',
    'Kids Room',
  ];

  static const _styles = [
    'Modern',
    'Minimalist',
    'Scandinavian',
    'Luxury',
    'Contemporary',
    'Traditional',
    'Bohemian',
  ];

  static const _colorOptions = [
    'Warm White',
    'Charcoal',
    'Sage Green',
    'Navy Blue',
    'Dusty Rose',
    'Terracotta',
    'Gold',
  ];

  @override
  void initState() {
    super.initState();

    if (widget.preselectedStyle != null) {
      _designStyle = widget.preselectedStyle;
    }

    if (widget.referenceImageUrl != null) {
      _urlCtrl.text = widget.referenceImageUrl!;
    }
  }

  @override
  void dispose() {
    _urlCtrl.dispose();
    _promptCtrl.dispose();
    super.dispose();
  }

  // Pick image using image_picker.
  // XFile and readAsBytes work on Web and Android.
  Future<void> _pickPhoto(ImageSource source) async {
    try {
      final file = await _picker.pickImage(
        source: source,
        imageQuality: 85,
        maxWidth: 1600,
        maxHeight: 1600,
      );

      if (file == null) return;

      final bytes = await file.readAsBytes();

      if (!mounted) return;

      setState(() {
        _pickedImageBytes = bytes;
        _urlCtrl.clear();
      });
    } catch (e) {
      if (!mounted) return;

      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('Unable to select image: $e'),
        ),
      );
    }
  }

  Future<void> _generate() async {
    if (_roomType == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Please select a room type'),
        ),
      );
      return;
    }

    if (_designStyle == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Please select a design style'),
        ),
      );
      return;
    }

    if (_pickedImageBytes == null && _urlCtrl.text.trim().isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            'Please add a photo of your room (camera, gallery or image URL)',
          ),
        ),
      );
      return;
    }

    setState(() {
      _loading = true;
      _loadingMsg = 'Analyzing room...';
      _concepts = [];
      _originalImageUrl = null;
      _designId = null;
    });

    try {
      String? b64;

      String? imageUrl = _urlCtrl.text.trim().isNotEmpty
          ? _urlCtrl.text.trim()
          : null;

      if (_pickedImageBytes != null) {
        b64 = base64Encode(_pickedImageBytes!);
        imageUrl = null;
      }

      final payload = {
        if (b64 != null) 'imageBase64': b64,
        if (imageUrl != null && b64 == null) 'imageUrl': imageUrl,
        'roomType': _roomType,
        'designStyle': _designStyle,
        'budgetInr': _budgetInr,
        'customPrompt': _promptCtrl.text,
        'preferredColors': _selectedColors.toList(),
        'numConcepts': 2,
        if (widget.referenceImageUrl != null)
          'referenceImageUrl': widget.referenceImageUrl,
      };

      final genRes = await apiClient.dio.post(
        '/ai-designs/generate',
        data: payload,
      );

      final jobId = genRes.data['data']['aiJobId'] ??
          genRes.data['data']['_id'];

      Map<String, dynamic> jobData = genRes.data['data'];

      setState(() {
        _loadingMsg = 'Generating concepts...';
      });

      for (int i = 0; i < 60; i++) {
        final status = jobData['status'];

        if (status == 'completed' || status == 'failed') {
          break;
        }

        await Future.delayed(
          const Duration(milliseconds: 1500),
        );

        final poll = await apiClient.dio.get(
          '/ai-designs/jobs/$jobId',
        );

        jobData = poll.data['data'];
      }

      if (jobData['status'] == 'failed') {
        throw Exception(
          jobData['error'] ?? 'Design generation failed',
        );
      }

      if (jobData['status'] != 'completed') {
        throw Exception(
          'Still processing. Please check again in a moment.',
        );
      }

      final orig = jobData['originalImageUrl'] as String?;

      if (!mounted) return;

      setState(() {
        _designId = jobData['_id'] as String?;

        _originalImageUrl =
            (orig != null && orig.isNotEmpty)
                ? ApiConfig.mediaUrl(orig)
                : null;

        _concepts = (jobData['concepts'] as List?) ?? [];
      });
    } catch (e) {
      if (mounted) {
        final msg = e is Exception &&
                e.toString().startsWith('Exception: ')
            ? e.toString().substring(11)
            : apiError(e, 'AI design failed. Please try again.');

        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(msg)),
        );
      }
    } finally {
      if (mounted) {
        setState(() => _loading = false);
      }
    }
  }

  Future<void> _saveFavourite() async {
    if (_designId == null) return;

    try {
      await apiClient.dio.post(
        '/ai-designs/$_designId/favourite',
        data: {'isFavourite': true},
      );

      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Design saved to your favourites'),
          ),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(apiError(e))),
        );
      }
    }
  }

  Future<void> _requestImplementation(
    Map<String, dynamic> concept,
  ) async {
    if (_designId == null) return;

    try {
      await apiClient.dio.post(
        '/ai-designs/$_designId/request-implementation',
        data: {
          'conceptId': concept['conceptId'],
        },
      );

      if (!mounted) return;

      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            'Sent to InterioX! A designer will review it. '
            'Track progress under My Projects.',
          ),
          backgroundColor: Colors.green,
        ),
      );

      context.go('/projects');
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(apiError(e))),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final fmt = NumberFormat.currency(
      locale: 'en_IN',
      symbol: '₹',
      decimalDigits: 0,
    );

    return Stack(
      children: [
        Scaffold(
          backgroundColor: InterioXColors.warmIvory,
          appBar: AppBar(
            title: const Text('AI Interior Designer'),
          ),
          body: ListView(
            padding: const EdgeInsets.fromLTRB(20, 16, 20, 100),
            children: [
              // Step 1: Room type
              _sectionHeader('1. Select Room Type'),

              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: _roomTypes.map((rt) {
                  final selected = _roomType == rt;

                  return ChoiceChip(
                    label: Text(rt),
                    selected: selected,
                    selectedColor:
                        InterioXColors.mutedGold.withValues(alpha: 0.3),
                    checkmarkColor: InterioXColors.charcoal,
                    onSelected: (_) {
                      setState(() => _roomType = rt);
                    },
                    labelStyle: TextStyle(
                      fontWeight: selected
                          ? FontWeight.bold
                          : FontWeight.normal,
                      color: InterioXColors.charcoal,
                    ),
                  );
                }).toList(),
              ),

              const SizedBox(height: 20),

              // Step 2: Design style
              _sectionHeader('2. Choose Design Style'),

              SizedBox(
                height: 40,
                child: ListView.separated(
                  scrollDirection: Axis.horizontal,
                  itemCount: _styles.length,
                  separatorBuilder: (_, __) =>
                      const SizedBox(width: 8),
                  itemBuilder: (_, i) {
                    final style = _styles[i];
                    final selected = _designStyle == style;

                    return ChoiceChip(
                      label: Text(style),
                      selected: selected,
                      selectedColor: InterioXColors.charcoal,
                      onSelected: (_) {
                        setState(() => _designStyle = style);
                      },
                      labelStyle: TextStyle(
                        color: selected
                            ? Colors.white
                            : InterioXColors.charcoal,
                        fontWeight: selected
                            ? FontWeight.bold
                            : FontWeight.normal,
                      ),
                    );
                  },
                ),
              ),

              const SizedBox(height: 20),

              // Step 3: Requirements
              _sectionHeader('3. Enter Requirements'),

              TextField(
                controller: _promptCtrl,
                maxLines: 3,
                decoration: const InputDecoration(
                  labelText: 'Custom requirements',
                  hintText:
                      'e.g. King bed, warm lighting, wooden accents...',
                ),
              ),

              const SizedBox(height: 14),

              Text(
                'Budget: ${fmt.format(_budgetInr)}',
                style: const TextStyle(
                  fontWeight: FontWeight.w600,
                  color: InterioXColors.charcoal,
                ),
              ),

              Slider(
                value: _budgetInr,
                min: 50000,
                max: 2000000,
                divisions: 39,
                activeColor: InterioXColors.mutedGold,
                inactiveColor:
                    InterioXColors.mutedGold.withValues(alpha: 0.2),
                label: fmt.format(_budgetInr),
                onChanged: (value) {
                  setState(() => _budgetInr = value);
                },
              ),

              const SizedBox(height: 8),

              const Text(
                'Preferred Colors',
                style: TextStyle(
                  fontWeight: FontWeight.w500,
                  color: InterioXColors.charcoal,
                ),
              ),

              const SizedBox(height: 8),

              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: _colorOptions.map((color) {
                  final selected = _selectedColors.contains(color);

                  return FilterChip(
                    label: Text(color),
                    selected: selected,
                    onSelected: (value) {
                      setState(() {
                        if (value) {
                          _selectedColors.add(color);
                        } else {
                          _selectedColors.remove(color);
                        }
                      });
                    },
                    selectedColor:
                        InterioXColors.mutedGold.withValues(alpha: 0.25),
                    checkmarkColor: InterioXColors.charcoal,
                  );
                }).toList(),
              ),

              const SizedBox(height: 20),

              // Step 4: Image input
              _sectionHeader('4. Add Your Room Photo'),

              Row(
                children: [
                  Expanded(
                    child: OutlinedButton.icon(
                      onPressed: () => _pickPhoto(ImageSource.camera),
                      icon: const Icon(
                        Icons.camera_alt_outlined,
                        size: 18,
                      ),
                      label: const Text('Camera'),
                    ),
                  ),

                  const SizedBox(width: 10),

                  Expanded(
                    child: OutlinedButton.icon(
                      onPressed: () => _pickPhoto(ImageSource.gallery),
                      icon: const Icon(
                        Icons.photo_outlined,
                        size: 18,
                      ),
                      label: const Text('Gallery'),
                    ),
                  ),
                ],
              ),

              const SizedBox(height: 10),

              TextField(
                controller: _urlCtrl,
                onChanged: (value) {
                  if (value.trim().isNotEmpty &&
                      _pickedImageBytes != null) {
                    setState(() {
                      _pickedImageBytes = null;
                    });
                  }
                },
                decoration: const InputDecoration(
                  labelText: 'Or paste image URL',
                  prefixIcon: Icon(Icons.link),
                ),
              ),

              // Flutter Web-compatible image preview.
              if (_pickedImageBytes != null) ...[
                const SizedBox(height: 12),

                ClipRRect(
                  borderRadius: BorderRadius.circular(14),
                  child: Image.memory(
                    _pickedImageBytes!,
                    height: 180,
                    width: double.infinity,
                    fit: BoxFit.cover,
                    errorBuilder: (_, __, ___) {
                      return Container(
                        height: 180,
                        color: InterioXColors.warmIvory,
                        child: const Center(
                          child: Icon(
                            Icons.broken_image_outlined,
                            size: 40,
                          ),
                        ),
                      );
                    },
                  ),
                ),

                const SizedBox(height: 8),

                TextButton.icon(
                  onPressed: () {
                    setState(() {
                      _pickedImageBytes = null;
                    });
                  },
                  icon: const Icon(Icons.delete_outline),
                  label: const Text('Remove selected image'),
                ),
              ],

              const SizedBox(height: 28),

              // Generate button
              IxButton(
                label: 'Analyze & Generate AI Concepts',
                isLoading: _loading,
                icon: Icons.auto_awesome,
                width: double.infinity,
                onPressed: _generate,
              ),

              // Generated results
              if (_concepts.isNotEmpty) ...[
                const SizedBox(height: 32),

                const Text(
                  'AI Design Concepts',
                  style: TextStyle(
                    fontSize: 18,
                    fontWeight: FontWeight.bold,
                    color: InterioXColors.charcoal,
                  ),
                ),

                const SizedBox(height: 4),

                const Text(
                  'Swipe to explore your personalized designs',
                  style: TextStyle(
                    color: InterioXColors.neutralGrey,
                    fontSize: 13,
                  ),
                ),

                const SizedBox(height: 16),

                // Before / After comparison
                if (_originalImageUrl != null &&
                    (_concepts.first['imageUrl'] ??
                        _concepts.first['generated_image_url']) !=
                        null) ...[
                  const Text(
                    'Before & After Comparison',
                    style: TextStyle(
                      fontWeight: FontWeight.w600,
                      color: InterioXColors.charcoal,
                    ),
                  ),

                  const SizedBox(height: 8),

                  BeforeAfterComparisonSlider(
                    beforeImageUrl: _originalImageUrl!,
                    afterImageUrl: ApiConfig.mediaUrl(
                      (_concepts.first['imageUrl'] ??
                              _concepts.first['generated_image_url'])
                          as String?,
                    ),
                  ),

                  const SizedBox(height: 20),
                ],

                ..._concepts.asMap().entries.map((entry) {
                  final index = entry.key;
                  final concept =
                      entry.value as Map<String, dynamic>;

                  return _conceptCard(concept, index);
                }),
              ],
            ],
          ),
        ),

        if (_loading)
          LoadingOverlay(message: _loadingMsg),
      ],
    );
  }

  Widget _sectionHeader(String text) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Text(
        text,
        style: const TextStyle(
          fontSize: 15,
          fontWeight: FontWeight.bold,
          color: InterioXColors.charcoal,
        ),
      ),
    );
  }

  Widget _conceptCard(
    Map<String, dynamic> concept,
    int index,
  ) {
    final fmt = NumberFormat.currency(
      locale: 'en_IN',
      symbol: '₹',
      decimalDigits: 0,
    );

    final rawImage =
        (concept['imageUrl'] ?? concept['generated_image_url'])
            as String?;

    final imageUrl = (rawImage == null || rawImage.isEmpty)
        ? null
        : ApiConfig.mediaUrl(rawImage);

    final totalCost = concept['totalEstimatedCostInr'];

    final palette =
        (concept['colorPalette'] as List<dynamic>? ?? []);

    final furniture =
        (concept['furnitureSuggestions'] as List<dynamic>? ?? []);

    final costBreakdown =
        concept['costBreakdown'] as Map<String, dynamic>?;

    return Container(
      margin: const EdgeInsets.only(bottom: 20),
      decoration: BoxDecoration(
        color: InterioXColors.surfaceWhite,
        borderRadius: BorderRadius.circular(20),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.07),
            blurRadius: 12,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Generated concept image
          ClipRRect(
            borderRadius: const BorderRadius.vertical(
              top: Radius.circular(20),
            ),
            child: imageUrl != null
                ? CachedNetworkImage(
                    imageUrl: imageUrl,
                    height: 200,
                    width: double.infinity,
                    fit: BoxFit.cover,
                    placeholder: (_, __) => Container(
                      height: 200,
                      color: InterioXColors.warmIvory,
                      child: const Center(
                        child: CircularProgressIndicator(
                          color: InterioXColors.mutedGold,
                          strokeWidth: 2,
                        ),
                      ),
                    ),
                    errorWidget: (_, __, ___) => Container(
                      height: 200,
                      color: InterioXColors.warmIvory,
                      child: const Icon(
                        Icons.image_not_supported_outlined,
                        color: InterioXColors.neutralGrey,
                        size: 40,
                      ),
                    ),
                  )
                : Container(
                    height: 160,
                    color: InterioXColors.warmIvory,
                    child: const Center(
                      child: Icon(
                        Icons.design_services,
                        size: 48,
                        color: InterioXColors.mutedGold,
                      ),
                    ),
                  ),
          ),

          Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        concept['title'] ?? 'Concept ${index + 1}',
                        style: const TextStyle(
                          fontSize: 16,
                          fontWeight: FontWeight.bold,
                          color: InterioXColors.charcoal,
                        ),
                      ),
                    ),

                    if (concept['style'] != null)
                      StatusChip(
                        status:
                            (concept['style'] as String).toLowerCase(),
                      ),
                  ],
                ),

                if (concept['description'] != null) ...[
                  const SizedBox(height: 8),

                  Text(
                    concept['description'],
                    style: const TextStyle(
                      color: InterioXColors.neutralGrey,
                      fontSize: 13,
                    ),
                  ),
                ],

                // Cost breakdown
                if (costBreakdown != null) ...[
                  const SizedBox(height: 14),

                  const Text(
                    'Cost Breakdown',
                    style: TextStyle(
                      fontWeight: FontWeight.w600,
                      color: InterioXColors.charcoal,
                      fontSize: 13,
                    ),
                  ),

                  const SizedBox(height: 6),

                  ...costBreakdown.entries.map(
                    (entry) => Padding(
                      padding: const EdgeInsets.only(bottom: 4),
                      child: Row(
                        mainAxisAlignment:
                            MainAxisAlignment.spaceBetween,
                        children: [
                          Text(
                            entry.key.replaceAll('_', ' '),
                            style: const TextStyle(
                              fontSize: 12,
                              color: InterioXColors.neutralGrey,
                            ),
                          ),

                          Text(
                            entry.value is num
                                ? fmt.format(entry.value)
                                : '${entry.value}',
                            style: const TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w500,
                              color: InterioXColors.charcoal,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ],

                if (totalCost is num) ...[
                  const Divider(height: 18),

                  Row(
                    mainAxisAlignment:
                        MainAxisAlignment.spaceBetween,
                    children: [
                      const Text(
                        'Approx. total',
                        style: TextStyle(
                          fontWeight: FontWeight.w600,
                          color: InterioXColors.charcoal,
                          fontSize: 13,
                        ),
                      ),

                      Text(
                        fmt.format(totalCost),
                        style: const TextStyle(
                          fontWeight: FontWeight.bold,
                          color: InterioXColors.charcoal,
                        ),
                      ),
                    ],
                  ),
                ],

                // Color palette
                if (palette.isNotEmpty) ...[
                  const SizedBox(height: 14),

                  const Text(
                    'Color Palette',
                    style: TextStyle(
                      fontWeight: FontWeight.w600,
                      color: InterioXColors.charcoal,
                      fontSize: 13,
                    ),
                  ),

                  const SizedBox(height: 8),

                  Wrap(
                    spacing: 6,
                    children: palette.map((color) {
                      return Chip(
                        label: Text(
                          '$color',
                          style: const TextStyle(fontSize: 11),
                        ),
                        backgroundColor: InterioXColors.warmIvory,
                        padding: EdgeInsets.zero,
                        materialTapTargetSize:
                            MaterialTapTargetSize.shrinkWrap,
                      );
                    }).toList(),
                  ),
                ],

                // Furniture suggestions
                if (furniture.isNotEmpty) ...[
                  const SizedBox(height: 10),

                  const Text(
                    'Furniture Suggestions',
                    style: TextStyle(
                      fontWeight: FontWeight.w600,
                      color: InterioXColors.charcoal,
                      fontSize: 13,
                    ),
                  ),

                  const SizedBox(height: 6),

                  Wrap(
                    spacing: 6,
                    runSpacing: 6,
                    children: furniture.map((item) {
                      return Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 10,
                          vertical: 4,
                        ),
                        decoration: BoxDecoration(
                          color: InterioXColors.warmIvory,
                          borderRadius: BorderRadius.circular(8),
                          border: Border.all(
                            color: Colors.black.withValues(alpha: 0.07),
                          ),
                        ),
                        child: Text(
                          '$item',
                          style: const TextStyle(
                            fontSize: 11,
                            color: InterioXColors.charcoal,
                          ),
                        ),
                      );
                    }).toList(),
                  ),
                ],

                if (concept['aiNotice'] is String) ...[
                  const SizedBox(height: 12),

                  Text(
                    concept['aiNotice'] as String,
                    style: const TextStyle(
                      fontSize: 11,
                      color: InterioXColors.neutralGrey,
                    ),
                  ),
                ],

                const SizedBox(height: 16),

                IxButton.outlined(
                  label: 'Save Design',
                  icon: Icons.favorite_border,
                  width: double.infinity,
                  onPressed: _saveFavourite,
                ),

                const SizedBox(height: 10),

                IxButton(
                  label: 'Request InterioX to Implement',
                  icon: Icons.handyman_outlined,
                  width: double.infinity,
                  onPressed: () {
                    _requestImplementation(concept);
                  },
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
