package com.supermarketcontrol;

import javax.swing.JOptionPane;
import javax.swing.SwingUtilities;
import java.io.IOException;
import java.sql.SQLException;

public final class Main {
    private Main() {
    }

    public static void main(String[] args) {
        SwingUtilities.invokeLater(() -> {
            try {
                ProductRepository repository = new ProductRepository();
                repository.initialize();
                new MainWindow(repository).setVisible(true);
            } catch (IOException | SQLException exception) {
                JOptionPane.showMessageDialog(null,
                        "No se pudo iniciar SuperMarket Control: " + exception.getMessage(),
                        "Error de inicio", JOptionPane.ERROR_MESSAGE);
            }
        });
    }
}
