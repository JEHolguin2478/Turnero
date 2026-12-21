package com.supermarketcontrol;

import javax.swing.BorderFactory;
import javax.swing.JButton;
import javax.swing.JComboBox;
import javax.swing.JFrame;
import javax.swing.JLabel;
import javax.swing.JOptionPane;
import javax.swing.JPanel;
import javax.swing.JScrollPane;
import javax.swing.JTable;
import javax.swing.JTextField;
import javax.swing.table.DefaultTableModel;
import java.awt.BorderLayout;
import java.awt.Color;
import java.awt.Dimension;
import java.awt.Font;
import java.awt.GridLayout;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.SQLException;
import java.text.NumberFormat;
import java.util.List;
import java.util.Locale;

public final class MainWindow extends JFrame {
    private static final Color NAVY = new Color(22, 48, 69);
    private static final Color GREEN = new Color(20, 125, 86);
    private static final Color MUTED = new Color(111, 130, 145);
    private static final Color BACKGROUND = new Color(243, 247, 249);

    private final ProductRepository repository;
    private final JTextField nameField = new JTextField();
    private final JComboBox<String> categoryField = new JComboBox<>(new String[]{
            "Abarrotes", "Bebidas", "Frutas y verduras", "Lácteos", "Aseo", "Otros"
    });
    private final JTextField priceField = new JTextField();
    private final JTextField quantityField = new JTextField();
    private final JLabel productCount = new JLabel("0 productos");
    private final DefaultTableModel tableModel = new DefaultTableModel(
            new Object[]{"Producto", "Categoría", "Precio", "Cantidad"}, 0
    ) {
        @Override
        public boolean isCellEditable(int row, int column) {
            return false;
        }
    };

    public MainWindow(ProductRepository repository) throws SQLException {
        this.repository = repository;
        setTitle("SuperMarket Control");
        setDefaultCloseOperation(JFrame.EXIT_ON_CLOSE);
        setMinimumSize(new Dimension(900, 600));
        setSize(1120, 720);
        setLocationRelativeTo(null);
        getContentPane().setBackground(BACKGROUND);
        getContentPane().setLayout(new BorderLayout(0, 22));
        ((JPanel) getContentPane()).setBorder(BorderFactory.createEmptyBorder(28, 32, 28, 32));
        add(createHeader(), BorderLayout.NORTH);
        add(createContent(), BorderLayout.CENTER);
        refreshProducts();
    }

    private JPanel createHeader() {
        JPanel header = new JPanel(new BorderLayout(12, 6));
        header.setOpaque(false);
        JLabel title = new JLabel("SuperMarket Control");
        title.setFont(new Font("SansSerif", Font.BOLD, 28));
        title.setForeground(NAVY);
        JLabel subtitle = new JLabel("Registra productos y consulta tu inventario en un solo lugar.");
        subtitle.setFont(new Font("SansSerif", Font.PLAIN, 14));
        subtitle.setForeground(MUTED);

        JPanel titleBlock = new JPanel(new GridLayout(2, 1, 0, 6));
        titleBlock.setOpaque(false);
        titleBlock.add(title);
        titleBlock.add(subtitle);
        header.add(titleBlock, BorderLayout.WEST);
        return header;
    }

    private JPanel createContent() {
        JPanel content = new JPanel(new BorderLayout(20, 0));
        content.setOpaque(false);
        content.add(createFormCard(), BorderLayout.WEST);
        content.add(createProductsCard(), BorderLayout.CENTER);
        return content;
    }

    private JPanel createFormCard() {
        JPanel card = createCard();
        card.setPreferredSize(new Dimension(330, 0));
        card.setLayout(new BorderLayout(0, 18));
        JLabel heading = new JLabel("Registrar producto");
        heading.setFont(new Font("SansSerif", Font.BOLD, 19));
        heading.setForeground(NAVY);
        card.add(heading, BorderLayout.NORTH);

        categoryField.setEditable(true);
        JPanel fields = new JPanel(new GridLayout(8, 1, 0, 7));
        fields.setOpaque(false);
        addField(fields, "Nombre del producto", nameField);
        addField(fields, "Categoría", categoryField);
        addField(fields, "Precio (COP)", priceField);
        addField(fields, "Cantidad disponible", quantityField);
        card.add(fields, BorderLayout.CENTER);

        JButton saveButton = new JButton("Guardar producto");
        saveButton.setFont(new Font("SansSerif", Font.BOLD, 14));
        saveButton.setForeground(Color.WHITE);
        saveButton.setBackground(GREEN);
        saveButton.setFocusPainted(false);
        saveButton.setBorder(BorderFactory.createEmptyBorder(13, 16, 13, 16));
        saveButton.addActionListener(event -> saveProduct());

        JButton clearButton = new JButton("Limpiar formulario");
        clearButton.setFocusPainted(false);
        clearButton.addActionListener(event -> clearForm());
        JPanel actions = new JPanel(new GridLayout(2, 1, 0, 8));
        actions.setOpaque(false);
        actions.add(saveButton);
        actions.add(clearButton);
        card.add(actions, BorderLayout.SOUTH);
        return card;
    }

    private JPanel createProductsCard() {
        JPanel card = createCard();
        card.setLayout(new BorderLayout(0, 16));
        JPanel heading = new JPanel(new BorderLayout());
        heading.setOpaque(false);
        JLabel title = new JLabel("Productos registrados");
        title.setFont(new Font("SansSerif", Font.BOLD, 19));
        title.setForeground(NAVY);
        productCount.setFont(new Font("SansSerif", Font.PLAIN, 13));
        productCount.setForeground(MUTED);
        heading.add(title, BorderLayout.WEST);
        heading.add(productCount, BorderLayout.EAST);
        card.add(heading, BorderLayout.NORTH);

        JTable table = new JTable(tableModel);
        table.setRowHeight(38);
        table.setFont(new Font("SansSerif", Font.PLAIN, 14));
        table.setForeground(NAVY);
        table.setGridColor(new Color(231, 237, 241));
        table.setShowVerticalLines(false);
        table.setSelectionBackground(new Color(231, 245, 237));
        table.setSelectionForeground(NAVY);
        table.getTableHeader().setFont(new Font("SansSerif", Font.BOLD, 12));
        table.getTableHeader().setForeground(MUTED);
        table.getTableHeader().setBackground(new Color(247, 249, 250));
        table.getTableHeader().setPreferredSize(new Dimension(0, 40));
        table.setFillsViewportHeight(true);

        JScrollPane scrollPane = new JScrollPane(table);
        scrollPane.setBorder(BorderFactory.createLineBorder(new Color(231, 237, 241)));
        card.add(scrollPane, BorderLayout.CENTER);
        return card;
    }

    private JPanel createCard() {
        JPanel card = new JPanel();
        card.setBackground(Color.WHITE);
        card.setBorder(BorderFactory.createCompoundBorder(
                BorderFactory.createLineBorder(new Color(228, 235, 239)),
                BorderFactory.createEmptyBorder(22, 22, 22, 22)
        ));
        return card;
    }

    private void addField(JPanel fields, String labelText, java.awt.Component input) {
        JLabel label = new JLabel(labelText);
        label.setFont(new Font("SansSerif", Font.BOLD, 12));
        label.setForeground(MUTED);
        fields.add(label);
        input.setFont(new Font("SansSerif", Font.PLAIN, 14));
        input.setPreferredSize(new Dimension(0, 38));
        fields.add(input);
    }

    private void saveProduct() {
        try {
            Product product = readProduct();
            repository.save(product);
            refreshProducts();
            clearForm();
            JOptionPane.showMessageDialog(this, "El producto se guardó correctamente.",
                    "Producto guardado", JOptionPane.INFORMATION_MESSAGE);
        } catch (IllegalArgumentException exception) {
            JOptionPane.showMessageDialog(this, exception.getMessage(),
                    "Revisa los datos", JOptionPane.WARNING_MESSAGE);
        } catch (SQLException exception) {
            JOptionPane.showMessageDialog(this, "No se pudo guardar o consultar el producto: "
                            + exception.getMessage(),
                    "Error de base de datos", JOptionPane.ERROR_MESSAGE);
        }
    }

    private Product readProduct() {
        String name = nameField.getText().trim();
        Object categoryValue = categoryField.getEditor().getItem();
        String category = categoryValue == null ? "" : categoryValue.toString().trim();
        String rawPrice = priceField.getText().trim().replace(",", ".");
        String rawQuantity = quantityField.getText().trim();
        if (name.isEmpty()) {
            throw new IllegalArgumentException("Escribe el nombre del producto.");
        }
        if (category.isEmpty()) {
            throw new IllegalArgumentException("Escribe o selecciona una categoría.");
        }

        BigDecimal price;
        try {
            price = new BigDecimal(rawPrice).setScale(2, RoundingMode.UNNECESSARY);
        } catch (NumberFormatException | ArithmeticException exception) {
            throw new IllegalArgumentException("Ingresa un precio válido con máximo dos decimales.");
        }
        if (price.signum() < 0) {
            throw new IllegalArgumentException("El precio no puede ser negativo.");
        }
        try {
            price.movePointRight(2).longValueExact();
        } catch (ArithmeticException exception) {
            throw new IllegalArgumentException("El precio ingresado es demasiado alto.");
        }

        int quantity;
        try {
            quantity = Integer.parseInt(rawQuantity);
        } catch (NumberFormatException exception) {
            throw new IllegalArgumentException("La cantidad debe ser un número entero.");
        }
        if (quantity < 0) {
            throw new IllegalArgumentException("La cantidad no puede ser negativa.");
        }
        return new Product(name, category, price, quantity);
    }

    private void refreshProducts() throws SQLException {
        List<Product> products = repository.findAll();
        tableModel.setRowCount(0);
        NumberFormat currency = NumberFormat.getCurrencyInstance(Locale.forLanguageTag("es-CO"));
        for (Product product : products) {
            tableModel.addRow(new Object[]{
                    product.name(), product.category(), currency.format(product.price()), product.quantity()
            });
        }
        productCount.setText(products.size() + (products.size() == 1 ? " producto" : " productos"));
    }

    private void clearForm() {
        nameField.setText("");
        categoryField.setSelectedItem("");
        priceField.setText("");
        quantityField.setText("");
        nameField.requestFocusInWindow();
    }
}
